import ts from "typescript";
import { extractMessages } from "./extract-i18n.mjs";

const attributes = new Set(["alt", "aria-label", "placeholder", "title"]);

// Only standalone labels in a verified translator scope. Mixed content, entities,
// dynamic values and components without a translator need a human decision.
export function planWrapping(root) {
  const files = new Map();
  const { diagnostics } = extractMessages(root, { onCandidate(node, scope) {
    const file = node.getSourceFile();
    const attribute = ts.isJsxAttribute(node);
    const value = attribute ? node.initializer : node;
    if (!value) return;
    if (attribute) {
      if (!attributes.has(node.name.getText())) return;
    } else {
      if (!ts.isJsxElement(node.parent) || node.parent.children.length !== 1) return;
      if (["script", "style", "code", "pre", "textarea"].includes(node.parent.openingElement.tagName.getText())) return;
    }
    const literal = ts.isJsxExpression(value) ? value.expression : value;
    if (!literal || !(ts.isJsxText(literal) || ts.isStringLiteral(literal))) return;
    // Replacing the entire expression must never erase comments.
    if (literal !== value && value.getText().slice(1, -1).trim() !== literal.getText()) return;
    const key = literal.text;
    if (!/[가-힣]/.test(key) || key.trim() !== key || /[&\r\n{}]/.test(key)) return;
    const start = value.getStart();
    const { line } = file.getLineAndCharacterOfPosition(start);
    if (!files.has(file.fileName)) files.set(file.fileName, { original: file.text, edits: [] });
    files.get(file.fileName).edits.push({ scope, line: line + 1, key, start, end: value.end });
  }});
  if (diagnostics.length) throw new Error(JSON.stringify(diagnostics));
  for (const plan of files.values()) {
    plan.content = plan.edits.reduceRight((text, edit) =>
      text.slice(0, edit.start) + "{t(" + JSON.stringify(edit.key) + ")}" + text.slice(edit.end), plan.original);
  }
  return files;
}
