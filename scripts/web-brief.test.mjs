import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(path, "utf8");
const root = "plugins/web-brief/";
const manifest = JSON.parse(read(root + ".codex-plugin/plugin.json"));
const catalog = JSON.parse(read(".agents/plugins/marketplace.json"));

test("Marketplace, plugin identity, install guide and skill agree", () => {
  assert.equal(catalog.name, "pokit-web");
  const entry = catalog.plugins.find((item) => item.name === manifest.name);
  assert.equal(entry.source.path + "/", "./" + root);
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
  assert.ok(
    read("docs/web-brief-install.md").startsWith(
      "# Web Brief " + manifest.version + "\n",
    ),
  );
  assert.match(
    read(root + "skills/web-brief/SKILL.md"),
    /^---\nname: web-brief\n/,
  );
  assert.ok(manifest.interface.shortDescription.length <= 30);
  assert.ok(readFileSync(root + manifest.interface.logo).length > 0);
});

test("The public ZIP has only reviewed files and matches the source tree", () => {
  const zip = "public/downloads/web-brief.zip";
  const expected = [
    ".agents/plugins/marketplace.json",
    "docs/web-brief-install.md",
    ...[
      ".codex-plugin/plugin.json",
      "assets/pokit.png",
      "skills/web-brief/SKILL.md",
      "skills/web-brief/agents/openai.yaml",
      "skills/web-brief/references/example.json",
      "skills/web-brief/references/brief.json",
    ].map((file) => root + file),
  ];
  const files = execFileSync("unzip", ["-Z1", zip], { encoding: "utf8" })
    .trim()
    .split("\n");
  assert.deepEqual(files.sort(), expected.sort());
  for (const file of files) {
    assert.ok(
      execFileSync("unzip", ["-p", zip, file]).equals(readFileSync(file)),
      "Stale ZIP entry: " + file,
    );
  }
});
