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
  cpSync(join(root, "skills"), join(stage, "skills"), { recursive: true });
  cpSync(join(root, "assets/pokit.png"), join(stage, "assets/pokit.png"));
  const skill = join(stage, "skills/web-brief/SKILL.md");
  const skillText = readFileSync(skill, "utf8");
  writeFileSync(
    skill,
    skillText.replace(
      "Draft web feature briefs, screen flows, design system reuse decisions and acceptance checks grounded in a website. Use for 웹 기능 기획서, 디자인 시스템 기반 기획, QA 체크리스트 or POKIT AI Infra JSON export.",
      "Open a pinned review of POKIT Web archive search in the live archive and Storybook. Use for POKIT search accessibility, filter behavior, search character handling, and related design briefs.",
    ).replace(
      "Write a product brief",
      "For an archive search review, call open_pokit_archive_review with the requested CSS viewport width (390 if unspecified) and choose the matching preset: empty_query for search focus and initial state, filtered_search for filter and sort preservation, or special_characters for literal ampersand and plus handling. Present both returned links and the QA checks in the requester's language. Explain that the live archive and Storybook use different content. Report checks as steps to perform. Users can compose and confirm Slack feedback on the POKIT review page.\n\nIf the user requests a brief, write a product brief",
    ).replace(
      "2. Check relevant pages",
      "2. For POKIT Web, call find_pokit_components for reuse evidence and get_pokit_design_tokens when exact tokens matter. Cite returned Storybook links. If a lookup fails, report the uncertainty and avoid inventing POKIT components or token values. For other websites, inspect their supplied material without treating the POKIT catalog as evidence. Check relevant pages",
    ),
  );
  writeFileSync(
    join(stage, "skills/web-brief/agents/openai.yaml"),
    [
      "interface:",
      '  display_name: "Web Brief for POKIT"',
      '  short_description: "Open pinned reviews of POKIT archive search"',
      '  default_prompt: "Open the POKIT archive search filter review at 390 px in the live site and Storybook."',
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
    description:
      "Open pinned reviews of POKIT archive search in the live site and Storybook with matching viewports and search conditions.",
    mcpServers: "./.mcp.json",
    interface: {
      ...source.interface,
      displayName: "Web Brief for POKIT",
      shortDescription: "Pinned POKIT archive search reviews",
      longDescription:
        "Reproduce POKIT archive search at a chosen screen width. Open the live archive and a Storybook fixture with matching starting conditions and a pin on the search field. Follow scenario-specific QA steps for keyboard focus, filter preservation, or special characters. Feedback is composed and confirmed on POKIT. Includes lookups for published components and design tokens.",
      privacyPolicyURL: website + "/privacy",
      termsOfServiceURL: website + "/terms",
      defaultPrompt: [
        "Open the POKIT archive search filter review at 390 px in the live site and Storybook.",
        "Show me how to review the empty POKIT search field for keyboard focus at 320 px.",
        "Open the POKIT archive search review for ampersands and plus signs at 768 px.",
      ],
    },
    extensions: {
      "com.openai": {
        review: {
          commerce: false,
          test_cases: {
            positive: [
              positive(
                "Review filtered search on mobile",
                "Open POKIT archive search at 390 px with a selected category and oldest-first sort. Give me the live and Storybook review links.",
                "open_pokit_archive_review",
                "Returns both links. Each opens a 390 px preview with a pin on the search field, 독서 in the field, Routine selected, and oldest-first sort. Lists the steps for submitting and clearing a query while preserving those filters.",
              ),
              positive(
                "Review keyboard focus at a narrow width",
                "Open a keyboard focus review of the empty POKIT search field at 320 px.",
                "open_pokit_archive_review",
                "Returns pinned live and Storybook links, an empty search field, and checks for a visible keyboard focus outline and an absent reset link.",
              ),
              positive(
                "Review literal special characters",
                "Give me a 768 px review of POKIT archive search for ampersands and plus signs.",
                "open_pokit_archive_review",
                "Both links recover the literal POKIT & 검색 + 2026 input. Lists checks for character preservation and the no-results recovery state if applicable.",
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
                "Unknown component",
                "Find the POKIT Web customer database editor component.",
                "No matching component is claimed. The assistant can suggest listing the catalog.",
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
            "Adds reproducible archive search reviews, opening the same starting state and viewport on the live POKIT site and in Storybook with a pinned search field and scenario-specific QA steps.",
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
