import { readFile, writeFile } from "node:fs/promises";
import { snapshot } from "./design/snapshot.mjs";
import { metrics } from "./design/audit.mjs";
import { designUsage } from "./lib/design-usage.mjs";

const css = await readFile(new URL("../src/app/globals.css", import.meta.url), "utf8");
const theme = css.match(/@theme(?:\s+static)?\s*\{([^}]+)\}/)?.[1];
if (!theme) throw new Error("POKIT @theme block is missing.");

const groups = { color: {}, breakpoint: {}, font: {} };
for (const [, group, name, raw] of theme.matchAll(/--(color|breakpoint|font)-([\w-]+):\s*([^;]+);/g)) {
  const value = raw.trim();
  if (group === "color") {
    if (!/^#[\da-f]{6}$/i.test(value)) throw new Error(`Unsupported color token: ${name}`);
    groups.color[name] = {
      $type: "color",
      $value: {
        colorSpace: "srgb",
        components: [1, 3, 5].map((offset) => parseInt(value.slice(offset, offset + 2), 16) / 255),
        alpha: 1,
        hex: value.toUpperCase(),
      },
    };
  } else if (group === "breakpoint") {
    const rem = value.match(/^(\d+(?:\.\d+)?)rem$/);
    if (!rem) throw new Error(`Unsupported breakpoint unit: ${name}`);
    groups.breakpoint[name] = { $type: "dimension", $value: { value: Number(rem[1]) * 16, unit: "px" } };
  } else {
    const family = value.match(/"([^"]+)"/)?.[1];
    if (!family) throw new Error(`Missing named font family: ${name}`);
    groups.font[name] = { $type: "fontFamily", $value: family };
  }
}
for (const [name, group] of Object.entries(groups)) {
  if (!Object.keys(group).length) throw new Error(`No tokens exported for ${name}`);
}
const usage = await designUsage(groups.color, css);
for (const [path, data] of [
  ["../public/downloads/pokit-web.tokens.json", groups],
  ["../src/design-system/token-usage.json", usage],
  ["../src/design-system/adoption.json", metrics(snapshot())],
]) {
  const destination = new URL(path, import.meta.url);
  const payload = JSON.stringify(data, null, 2) + "\n";
  if (process.argv.includes("--check")) {
    if (await readFile(destination, "utf8") !== payload)
      throw new Error(`Run npm run design:tokens to update ${path}.`);
  } else {
    await writeFile(destination, payload);
  }
}
