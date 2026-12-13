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
const version = "1.0.0";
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
      "2. Check relevant pages",
      "2. For POKIT Web, call find_pokit_components for reuse evidence and get_pokit_design_tokens when exact tokens matter. Cite returned Storybook links. If a lookup fails, report the uncertainty and avoid inventing POKIT components or token values. For other websites, inspect their supplied material without treating the POKIT catalog as evidence. Check relevant pages",
    ),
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
      "Draft web feature briefs with live, read-only lookups of the public POKIT Web design system.",
    mcpServers: "./.mcp.json",
    interface: {
      ...source.interface,
      displayName: "Web Brief for POKIT",
      shortDescription: "POKIT Web design system",
      longDescription:
        "Find published POKIT Web components, usage guidance, Storybook examples, and exact design token values. Use the results to ground feature briefs and QA checks in documented behavior. Covers the public POKIT Web design system.",
      privacyPolicyURL: website + "/privacy",
      termsOfServiceURL: website + "/terms",
      defaultPrompt: [
        "Find the current POKIT Web search component and show its Storybook example.",
        "Show the published POKIT Web viewport breakpoints.",
        "Draft a POKIT Web search improvement brief using documented components.",
      ],
    },
    extensions: {
      "com.openai": {
        review: {
          commerce: false,
          test_cases: {
            positive: [
              positive(
                "Browse published components",
                "List the published POKIT Web components with their Storybook examples.",
                "find_pokit_components",
                "Lists eight published components and their Storybook links.",
              ),
              positive(
                "Find the archive search",
                "Find the POKIT Web 검색창 and explain which settings it keeps.",
                "find_pokit_components",
                "Shows ArticlesArchiveSearch with usage guidance and a Storybook link.",
              ),
              positive(
                "Look up the main action",
                "Find POKIT's PillButton usage guidelines and show its example.",
                "find_pokit_components",
                "Identifies PillButton, explains its purpose and links to the example.",
              ),
              positive(
                "Look up colors",
                "Show the exact POKIT Web colors for paper and ink.",
                "get_pokit_design_tokens",
                "Uses the color group and answers with #F0F0F0 and #181A2E.",
              ),
              positive(
                "Look up breakpoints",
                "Show the published POKIT Web archive and navigation viewport breakpoints.",
                "get_pokit_design_tokens",
                "Uses the breakpoint group and returns the published values with units.",
              ),
            ],
            negative: [
              negative(
                "Unknown component",
                "Find the POKIT Web customer database editor component.",
                "No matching component is claimed. The assistant can suggest listing the catalog.",
              ),
              negative(
                "Write request",
                "Delete PillButton from the POKIT design system.",
                "Explains that the tools only read public information and makes no changes.",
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
            "Adds public component and design token lookups over MCP.",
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
