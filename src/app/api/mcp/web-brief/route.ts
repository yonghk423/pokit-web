import {
  McpServer,
  WebStandardStreamableHTTPServerTransport,
} from "@modelcontextprotocol/server";
import { z } from "zod";
import { site } from "@/config/site";
import { catalog } from "@/design-system/catalog";
import { archiveReviewSchema, openArchiveReview } from "@/lib/ai/archive-review";
import designTokens from "../../../../../public/downloads/pokit-web.tokens.json";

export const runtime = "nodejs";
export const maxDuration = 10;

const storyIds = {
  PillButton: "pill-button",
  ArticleCard: "article-card",
  ArticleArchiveListItem: "archive-list-item",
  SectionHeading: "section-heading",
  ArticlesArchiveSearch: "archive-search",
  ArticlePagination: "pagination",
  RelatedArticles: "related-articles",
  WellnessNewsDigest: "weekly-brief",
} satisfies Record<keyof typeof catalog, string>;

const components = Object.entries(catalog).map(([id, [name, usage]]) => ({
  id,
  name,
  usage,
  storybookUrl:
    site.siteUrl +
    "/storybook/index.html?path=/story/pokit-components--" +
    storyIds[id as keyof typeof storyIds],
}));
const guideUrl = site.siteUrl + "/ko/ai-infra/design-system";
const annotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

function createServer() {
  const server = new McpServer(
    { name: "pokit-web-design-system", version: "1.1.0" },
    {
      instructions:
        "Use these tools for the public POKIT Web design system and archive search reviews. For a reproducible archive search review, provide both returned review links and the checks. Describe the checks as steps for the user, since the tool does not run them.",
    },
  );

  server.registerTool(
    "find_pokit_components",
    {
      title: "Find POKIT Web components",
      description:
        "Find public POKIT Web design components by an exact component ID or a short Korean or English term such as 검색 or Search. Omit the query to list all components. Returns usage guidance and a working Storybook link for each match.",
      inputSchema: z.strictObject({
        query: z.string().trim().min(1).max(80).optional(),
      }),
      annotations,
    },
    async ({ query }) => {
      const term = query?.toLowerCase();
      const matches = term
        ? components.filter(({ id, name, usage }) =>
            [id, name, usage].some((value) =>
              value.toLowerCase().includes(term),
            ),
          )
        : components;
      const result = {
        matches,
        guideUrl,
        ...(matches.length
          ? {}
          : {
              message:
                "No published POKIT component matched. Try a shorter term or list the catalog. Treat unverified components as proposed work.",
            }),
      };
      return {
        structuredContent: result,
        content: [{ type: "text", text: JSON.stringify(result) }],
      };
    },
  );

  server.registerTool(
    "get_pokit_design_tokens",
    {
      title: "Get POKIT Web design tokens",
      description:
        "Look up published CSS design token values for colors, font families, or viewport breakpoints in the POKIT Web design system.",
      inputSchema: z.strictObject({
        group: z.enum(["color", "font", "breakpoint"]),
      }),
      annotations,
    },
    async ({ group }) => {
      const result = {
        group,
        tokens: designTokens[group],
        guideUrl,
        downloadUrl: site.siteUrl + "/downloads/pokit-web.tokens.json",
      };
      return {
        structuredContent: result,
        content: [{ type: "text", text: JSON.stringify(result) }],
      };
    },
  );
  server.registerTool(
    "open_pokit_archive_review",
    {
      title: "Open a pinned POKIT archive search review",
      description:
        "Prepare a reproducible review of POKIT's Korean archive search. Returns two links that reopen the pinned search field, one on the live archive and one in its Storybook example, with the selected viewport, starting search state, and QA steps. Use for POKIT archive search, including keyboard focus, filter preservation, and special characters. The tool creates links without running the checks, saving feedback, or posting to Slack.",
      inputSchema: archiveReviewSchema,
      annotations,
    },
    async (args) => {
      const result = openArchiveReview(args);
      return {
        structuredContent: result,
        content: [{ type: "text", text: JSON.stringify(result) }],
      };
    },
  );
  return server;
}

function methodNotAllowed() {
  return new Response(null, {
    status: 405,
    headers: { Allow: "POST", "Cache-Control": "no-store" },
  });
}

export const GET = methodNotAllowed;
export const DELETE = methodNotAllowed;

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (
    origin &&
    origin !== site.siteUrl &&
    origin !== "https://chatgpt.com" &&
    origin !== "https://platform.openai.com" &&
    !(
      process.env.NODE_ENV !== "production" &&
      origin === new URL(request.url).origin
    )
  ) {
    return new Response(null, {
      status: 403,
      headers: { "Cache-Control": "no-store" },
    });
  }
  const server = createServer();
  const transport = new WebStandardStreamableHTTPServerTransport({
    enableJsonResponse: true,
    maxRequestBodySize: 8192,
  });
  try {
    await server.connect(transport);
    const response = await transport.handleRequest(request);
    const headers = new Headers(response.headers);
    headers.set("Cache-Control", "no-store");
    return new Response(response.body, { status: response.status, headers });
  } finally {
    await server.close();
  }
}
