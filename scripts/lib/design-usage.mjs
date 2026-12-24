import { readFile } from "node:fs/promises";
import ts from "typescript";
import { tsImport } from "tsx/esm/api";

const { references } = await tsImport(
  "../../src/design-system/references.ts",
  import.meta.url,
);

// One node per documented component module. A dependency describes a possible
// render path, including conditional variants, rather than the current screen.
export async function designUsage(colors, css) {
  const files = new Map(
    Object.entries(references).map(([name, ref]) => [ref.file, name]),
  );
  const result = {};
  const pill = css.match(/@utility button-pill\s*\{([\s\S]*?)\n\}/)?.[1];
  if (!pill) throw new Error("Missing button-pill utility.");
  const pillColors = [...pill.matchAll(/var\(--color-([\w-]+)\)/g)].map(
    (match) => match[1],
  );
  for (const [file, name] of files) {
    const url = new URL(`../../src/components/${file}.tsx`, import.meta.url);
    const source = ts.createSourceFile(
      url.pathname,
      await readFile(url, "utf8"),
      ts.ScriptTarget.Latest,
    );
    const uses = new Set();
    const children = new Set();
    function visit(node) {
      if (ts.isImportDeclaration(node) && !node.importClause?.isTypeOnly) {
        const path = node.moduleSpecifier.text.match(
          /^(?:@\/components\/|\.\/)([\w-]+)$/,
        );
        if (path && files.has(path[1])) children.add(files.get(path[1]));
      }
      if (
        ts.isStringLiteralLike(node) ||
        ts.isTemplateMiddleOrTemplateTail(node) ||
        ts.isTemplateHead(node)
      ) {
        for (const token of node.text.split(/\s+/)) {
          const utility = token.split(":").at(-1).split("/")[0];
          if (utility === "button-pill")
            pillColors.forEach((color) => uses.add(color));
          const color = utility.match(
            /^(?:bg|text|border(?:-[trblxy])?|outline|decoration|ring|fill|stroke|from|via|to)-([\w-]+)$/,
          )?.[1];
          if (color && Object.hasOwn(colors, color)) uses.add(color);
          for (const [, key] of token.matchAll(/var\(--color-([\w-]+)\)/g)) {
            if (Object.hasOwn(colors, key)) uses.add(key);
          }
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
    result[name] = { colors: [...uses].sort(), imports: [...children].sort() };
  }
  return result;
}
