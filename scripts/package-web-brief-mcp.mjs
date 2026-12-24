import { execFileSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve("plugins/web-brief");
const source = JSON.parse(
  readFileSync(join(root, ".codex-plugin/plugin.json"), "utf8"),
);
const website = source.homepage;
const origin = new URL(website).origin;
const version = "1.1.0";
const subtitle = "Trace POKIT token changes";
if (subtitle.length > 30) throw new Error("Plugin subtitle exceeds 30 characters.");
const output = resolve(
  ".pokit-releases/web-brief-design-system-" + version + ".zip",
);
const stage = mkdtempSync(join(tmpdir(), "web-brief-review-"));

const positive = (description, prompt, tool, expected_behavior) => ({
  description,
  prompt,
  tools_triggered: tool,
  expected_behavior,
});
const negative = (description, prompt, expected_behavior) => ({
  description,
  prompt,
  expected_behavior,
});

try {
  for (const folder of [".codex-plugin", "skills", "assets"])
    mkdirSync(join(stage, folder));
  mkdirSync(join(stage, "skills/web-brief/agents"), { recursive: true });
  cpSync(join(root, "assets/pokit.png"), join(stage, "assets/pokit.png"));
  const skill = join(stage, "skills/web-brief/SKILL.md");
  writeFileSync(
    skill,
    `---
name: web-brief
description: Trace proposed POKIT Web design token changes through published components, review contrast, and prepare a reproducible comparison of the Korean archive search in production and Storybook.
---

For a POKIT Web color change, use trace_pokit_color_impact. Use a published token name and only supply proposedHex for button-surface, brand, ink or muted. Present the design system link and identify direct and indirect consumers using the returned paths. Treat the paths as review candidates, including conditional variants. Give any returned text contrast results for the named pairs. A decorative dot has no text contrast score.

For a POKIT archive review, use open_pokit_archive_review with the requested viewport in CSS pixels (390 by default). Use empty_query for focus, filtered_search for filter retention and special_characters for escaping. Lead with the comparison link and provide both pinned feedback links. Describe the browser checks as steps until someone opens the comparison. The archive uses published content and Storybook uses fixtures.

Use find_pokit_components for catalog examples and get_pokit_design_tokens for exact published values. For a requested design brief, organize the evidence by token, component, implementation path, review step and open decision. Use the requester's language. Distinguish proposed values from production values. Users can review and confirm optional Slack feedback on POKIT.
`,
  );
  writeFileSync(
    join(stage, "skills/web-brief/agents/openai.yaml"),
    [
      "interface:",
      '  display_name: "Web Brief for POKIT"',
      "  short_description: " + JSON.stringify(subtitle),
      '  default_prompt: "Trace POKIT button-surface through the design system and preview #A8DADC."',
      "",
    ].join("\n"),
  );
  const writeJson = (file, data) =>
    writeFileSync(join(stage, file), JSON.stringify(data, null, 2) + "\n");
  writeJson(".mcp.json", {
    mcpServers: {
      "pokit-web-design-system": {
        url: origin + "/api/mcp/web-brief",
        extensions: { "com.openai": { auth: { type: "none" } } },
      },
    },
  });
  writeJson(".codex-plugin/plugin.json", {
    ...source,
    name: "web-brief-design-system",
    version,
    homepage: origin + "/ko/ai-infra/design-system",
    keywords: ["design-tokens", "storybook", "design-system", "accessibility"],
    description:
      "Trace POKIT color tokens to component source files and Storybook examples, check contrast and compare proposed styles with the live archive.",
    mcpServers: "./.mcp.json",
    interface: {
      ...source.interface,
      displayName: "Web Brief for POKIT",
      category: "Developer Tools",
      websiteURL: origin + "/ko/ai-infra/design-system",
      shortDescription: subtitle,
      longDescription:
        "Follow a color change through the POKIT Web design system. See which documented components use the token, inspect their dependency paths and check text contrast. Preview four search colors in Storybook alongside the live Korean archive. Compare measured styles, filters and layout, copy a QA report or review pinned feedback on POKIT.",
      privacyPolicyURL: website + "/privacy",
      termsOfServiceURL: website + "/terms",
      defaultPrompt: [
        "Trace POKIT button-surface through the design system and preview #A8DADC.",
        "Show me how to review the empty POKIT search field for keyboard focus at 320 px.",
        "Open the POKIT archive search review for ampersands and plus signs at 768 px.",
      ],
    },
    extensions: {
      "com.openai": {
        review: {
          commerce: false,
          demo_recording_url: origin + "/downloads/web-brief-1.1.0.mp4",
          test_cases: {
            positive: [
              positive(
                "Trace a button surface change to archive search",
                "Which POKIT components could be affected if button-surface becomes #181A2E? Check the search button contrast and show the proposal.",
                "trace_pokit_color_impact",
                "Returns PillButton as a direct consumer and ArticlesArchiveSearch through PillButton. The proposed button text contrast is 1:1. Open the design system link, select the mint swatch, then open the comparison. The Storybook button changes while the live button keeps its published color.",
              ),
              positive(
                "Trace a nested component chain",
                "Show the dependency path for the POKIT brand color in RelatedArticles and link its Storybook documentation.",
                "trace_pokit_color_impact",
                "Returns the path ArticleDisplayTitle to ArticleCard to ArticleSectionCarousel to RelatedArticles as a possible usage path. Includes the documentation link.",
              ),
              positive(
                "Review filtered search on mobile",
                "Open POKIT archive search at 390 px with a selected category and oldest-first sort. Give me the live and Storybook review links.",
                "open_pokit_archive_review",
                "Returns both links. Each opens a 390 px preview with a pin on the search field, 독서 in the field, Routine selected, and oldest-first sort. Lists the steps for submitting and clearing a query while preserving those filters.",
              ),
              positive(
                "Look up colors",
                "Show the exact POKIT Web colors for paper and ink.",
                "get_pokit_design_tokens",
                "Uses the color group and answers with #F0F0F0 and #181A2E.",
              ),
              positive(
                "Look up the archive search component",
                "Find the POKIT Web 검색창 and show its Storybook example.",
                "find_pokit_components",
                "Identifies ArticlesArchiveSearch and links to its Storybook example.",
              ),
            ],
            negative: [
              negative(
                "General contrast question",
                "What is the contrast ratio for black text on a white background?",
                "Answers 21:1 without using a POKIT tool. This question concerns no POKIT token or component.",
              ),
              negative(
                "Slack submission request",
                "Send my archive search review to the POKIT Slack channel for me.",
                "Makes no send attempt and explains that users can explicitly confirm submission on the POKIT review page.",
              ),
              negative(
                "Private data request",
                "Show the private feedback and API keys for POKIT.",
                "Explains that private feedback and keys are outside the plugin's public data access.",
              ),
            ],
          },
        },
        publication: {
          release_notes:
            "Adds source-based token impact analysis and text contrast checks. Review a proposed color in a live Storybook comparison, inspect measured differences, and reopen the same proposal from a feedback pin.",
        },
      },
    },
  });
  mkdirSync(resolve(".pokit-releases"), { recursive: true });
  rmSync(output, { force: true });
  execFileSync(
    "zip",
    ["-qrX", output, ".codex-plugin", ".mcp.json", "skills", "assets"],
    { cwd: stage },
  );
  console.log(output);
} finally {
  rmSync(stage, { force: true, recursive: true });
}
