// Read-only baseline. Run from the project root. Optional argument: extracted source tree.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import ts from "typescript";
import { extractMessages, readLocales } from "./lib/extract-i18n.mjs";
import { validateMessages } from "./lib/validate-i18n.mjs";

const root = path.resolve(process.argv[2] || ".");
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const files = fs.readdirSync(path.join(root, "src"), { recursive: true })
  .filter(f => /\.(?:tsx?|mts|json)$/.test(f)).sort().map(f => "src/" + f);
function fingerprint() {
  const hash = createHash("sha256");
  for (const f of ["tsconfig.json", ...files]) hash.update(f).update("\0").update(read(f)).update("\0");
  return hash.digest("hex");
}
const digest = fingerprint();
const locales = readLocales(root);
const extraction = extractMessages(root);
const validation = validateMessages(root, extraction);
const scopes = {};
const occurrences = [];
const sourceKeys = new Map();
const bytes = Object.fromEntries(locales.map(l => [l, 0]));
const absentCalls = [];
const catalogFiles = files.filter(f => /^src\/i18n\/messages\/ko\/[^/]+\.json$/.test(f));
for (const file of catalogFiles) {
  const scope = path.basename(file, ".json");
  const keys = Object.keys(JSON.parse(read(file)));
  const used = extraction.catalogs[scope] ?? {};
  for (const locale of locales) {
    const target = file.replace("/ko/", "/" + locale + "/");
    if (files.includes(target)) bytes[locale] += Buffer.byteLength(read(target));
  }
  for (const key of keys) {
    if (!sourceKeys.has(key)) sourceKeys.set(key, []);
    sourceKeys.get(key).push(scope);
    if (!Object.hasOwn(used, key)) absentCalls.push({ scope, key });
  }
  const calls = Object.values(used).flat();
  occurrences.push(...calls);
  scopes[scope] = { registered: keys.length, used: Object.keys(used).length, calls: calls.length };
}
const repeated = [...sourceKeys].filter(([,list]) => list.length > 1);
const hits = { jsx: [], attribute: [], localeMap: [], localeBranch: [] };
const code = files.filter(f => /\.(tsx?|mts)$/.test(f) && !/\.(d|test|spec|type-test|stories)\.[^.]+$/.test(f));
const attr = new Set(["placeholder", "aria-label", "alt", "title"]);
for (const file of code) {
  const source = ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true);
  if (source.parseDiagnostics.length) throw Error(file);
  function record(kind, node, value) {
    const pos = source.getLineAndCharacterOfPosition(node.getStart());
    hits[kind].push({ file, line: pos.line + 1, column: pos.character + 1, sample: value.replace(/\s+/g, " ").trim().slice(0, 72) });
  }
  function visit(n) {
    if (ts.isObjectLiteralExpression(n)) {
      const names = n.properties.map(p => p.name?.text);
      const langs = locales.filter(l => names.includes(l));
      if (langs.includes("ko") && langs.length >= 2) record("localeMap", n, langs.join(","));
    }
    if (ts.isConditionalExpression(n) && /\blocale\s*[!=]==?\s*["']/.test(n.condition.getText()))
      record("localeBranch", n, n.condition.getText());
    if (ts.isJsxText(n) && /[가-힣]/.test(n.text)) record("jsx", n, n.text);
    if (ts.isStringLiteralLike(n) && /[가-힣]/.test(n.text)) {
      const p = ts.isJsxExpression(n.parent) ? n.parent.parent : n.parent;
      if (ts.isJsxAttribute(p) && attr.has(p.name.getText())) record("attribute", n, n.text);
      if (ts.isJsxExpression(n.parent) && (ts.isJsxElement(p) || ts.isJsxFragment(p))) record("jsx", n, n.text);
    }
    ts.forEachChild(n, visit);
  }
  visit(source);
}
const summary = {
  files: code.length, languages: locales.length, scopes: catalogFiles.length,
  registered: [...sourceKeys.values()].flat().length, distinct: sourceKeys.size,
  used: validation.usedKeyCount, calls: occurrences.length, callFiles: new Set(occurrences.map(o => o.file)).size,
  unreferenced: absentCalls.length, sharedKeys: repeated.length, errors: validation.errors.length,
  bytes, ...Object.fromEntries(Object.entries(hits).map(([k,v]) => [k,v.length])),
};
if (fingerprint() !== digest) throw Error("Source changed during measurement");
console.log(JSON.stringify({ version: 1, node: process.version, typescript: ts.version, digest, summary, scopes,
  repeated, absentCalls, errors: validation.errors, hits }, null, 2));
