import { posix as path } from "node:path";
import ts from "typescript";
import postcss from "postcss";
import { references } from "../../src/design-system/references.ts";
import { contrastRatio } from "../../src/design-system/contrast.ts";

const modules = new Map(
  Object.entries(references).map(([name, ref]) => [
    `src/components/${ref.file}`,
    name,
  ]),
);
export const rules = {
  color: "색상 리터럴을 테마 토큰으로 바꾸세요.",
  pill: "기존 공통 컨트롤과 역할을 비교하세요.",
  search: "글 검색이라면 ArticlesArchiveSearch를 검토하세요.",
  semantics:
    "동작은 PillButton, 주소 이동은 href가 있는 PillLink를 사용하세요.",
  nested: "링크와 버튼을 중첩하지 말고 형제 요소로 분리하세요.",
  empty: "빈 컨트롤에 표시 문구 또는 접근 가능한 이름을 제공하세요.",
  missing:
    "기존에 검사하던 명암비를 계산할 수 없습니다. 참조하는 토큰을 확인하세요.",
  contrast: "기본 텍스트의 명암비가 4.5:1 이상이어야 합니다.",
};
const literals =
  /#(?:[a-f\d]{8}|[a-f\d]{6}|[a-f\d]{3,4})(?![\w-])|\b(?:rgba?|hsla?|oklch|oklab|hwb|lab|lch|color)\([^)]*\)/gi;
const lineAt = (source, node) =>
  source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;

export function auditFile(file, text) {
  const issues = [],
    uses = [],
    tokens = {},
    exports = [];
  const flag = (line, rule, value, level = "error") =>
    issues.push({ file, line, rule, value, level });
  function colors(value, line) {
    for (const hit of value.replace(/url\([^)]*\)/gi, "").matchAll(literals)) {
      if (hit[0].includes("var(")) continue;
      flag(
        line + value.slice(0, hit.index).split("\n").length - 1,
        "color",
        hit[0].toLowerCase(),
      );
    }
  }
  if (file.endsWith(".css")) {
    const root = postcss.parse(text, { from: file });
    root.walkDecls((decl) => {
      if (
        file === "src/app/globals.css" &&
        decl.parent.name === "theme" &&
        /^--(color|breakpoint|font)-/.test(decl.prop)
      ) {
        tokens[decl.prop.slice(2)] = {
          value: decl.value,
          line: decl.source.start.line,
        };
        return;
      }
      if (!/^(?:content|src)$/i.test(decl.prop))
        colors(decl.value, decl.source.start.line);
    });
    root.walkAtRules("apply", (rule) =>
      colors(rule.params, rule.source.start.line),
    );
    return { issues, uses, tokens, exports };
  }

  const source = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const bindings = new Map(),
    variables = new Map();
  for (const node of source.statements) {
    if (
      ts.isImportDeclaration(node) &&
      node.importClause &&
      !node.importClause.isTypeOnly
    ) {
      const spec = node.moduleSpecifier.text;
      const target = (
        spec.startsWith(".")
          ? path.join(path.dirname(file), spec)
          : spec.replace(/^@\//, "src/")
      ).replace(/\.tsx?$/, "");
      const name = modules.get(target);
      const { namedBindings, name: defaultImport } = node.importClause;
      if (spec === "next/link" && defaultImport)
        bindings.set(defaultImport.text, "Link");
      if (name && namedBindings && ts.isNamedImports(namedBindings)) {
        for (const entry of namedBindings.elements) {
          const id = (entry.propertyName ?? entry.name).text;
          if (
            !entry.isTypeOnly &&
            (id === name || (id === "PillLink" && name === "PillButton"))
          )
            bindings.set(entry.name.text, id);
        }
      }
    }
    if (node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) {
      if (ts.isFunctionDeclaration(node) && node.name)
        exports.push(node.name.text);
      if (ts.isVariableStatement(node))
        for (const decl of node.declarationList.declarations)
          exports.push(decl.name.getText(source));
    }
  }
  // Trace static class/style constants once, even when referenced from several controls.
  const scanned = new Set();
  function strings(node, mode, seen = new Set()) {
    if (!node || seen.has(node)) return [];
    seen.add(node);
    if (ts.isIdentifier(node))
      return strings(variables.get(node.text), mode, seen);
    if (
      ts.isStringLiteralLike(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddleOrTemplateTail(node)
    ) {
      if (!scanned.has(node)) {
        scanned.add(node);
        if (mode === "style" || node.text.includes("["))
          colors(node.text, lineAt(source, node));
      }
      return [node.text];
    }
    if (ts.isConditionalExpression(node))
      return [
        ...strings(node.whenTrue, mode, seen),
        ...strings(node.whenFalse, mode, seen),
      ];
    if (ts.isPropertyAssignment(node))
      return strings(node.initializer, mode, seen);
    if (
      ts.isCallExpression(node) &&
      !/^(?:cn|clsx|twMerge|classNames)$/.test(node.expression.getText(source))
    )
      return [];
    const parts = [];
    ts.forEachChild(node, (child) => {
      parts.push(...strings(child, mode, seen));
    });
    return parts;
  }
  const interactive = new Set([
    "button",
    "a",
    "Link",
    "PillButton",
    "PillLink",
  ]);
  function visit(node, ancestor) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name))
      variables.set(node.name.text, node.initializer);
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const opening = ts.isJsxElement(node) ? node.openingElement : node;
      const tag = opening.tagName.getText(source);
      const bound = bindings.get(tag);
      const role = bound ?? tag;
      const line = lineAt(source, opening);
      if (bound && bound !== "Link") uses.push({ name: bound, file, line });
      const attrs = new Map();
      let spread = false;
      for (const a of opening.attributes.properties) {
        if (ts.isJsxSpreadAttribute(a)) {
          spread = true;
          continue;
        }
        const key = a.name.getText(source);
        const value =
          a.initializer && ts.isJsxExpression(a.initializer)
            ? a.initializer.expression
            : a.initializer;
        attrs.set(key, value);
        if (["style", "fill", "stroke", "color", "bgcolor"].includes(key))
          strings(value, "style");
      }
      const classes = strings(attrs.get("className"), "class").join(" ");
      if (bound === "ArticleCard") ancestor = "ArticleCard";
      if (interactive.has(role)) {
        if (ancestor) flag(line, "nested", ancestor + " > " + role);
        if (
          ((role === "PillButton" || role === "button") && attrs.has("href")) ||
          (role === "PillLink" && !attrs.has("href") && !spread)
        )
          flag(line, "semantics", role);
        if (
          !spread &&
          ![
            "aria-label",
            "aria-labelledby",
            "children",
            "title",
            "dangerouslySetInnerHTML",
          ].some((k) => attrs.has(k)) &&
          (!node.children ||
            node.children.every((c) =>
              ts.isJsxText(c)
                ? !c.text.trim()
                : ts.isJsxExpression(c) && !c.expression,
            ))
        )
          flag(line, "empty", role);
        if (
          ["a", "Link", "button"].includes(role) &&
          file !== "src/components/pill-button.tsx" &&
          (/\bbutton-pill\b/.test(classes) ||
            (/\brounded-full\b/.test(classes) &&
              /\bpx-\d/.test(classes) &&
              /\bpy-\d/.test(classes) &&
              /\bbg-/.test(classes)))
        )
          flag(
            line,
            "pill",
            role === "button" ? "PillButton" : "PillLink",
            "warning",
          );
        ancestor = role;
      }
      if (
        role === "input" &&
        attrs.get("type")?.text === "search" &&
        attrs.get("name")?.text === "q" &&
        file !== "src/components/articles-archive-search.tsx"
      )
        flag(line, "search", "ArticlesArchiveSearch", "warning");
      // A JSX element passed as a prop is not necessarily a DOM descendant.
      if (node.children)
        for (const child of node.children) visit(child, ancestor);
      for (const a of opening.attributes.properties) visit(a, undefined);
      return;
    }
    ts.forEachChild(node, (child) => visit(child, ancestor));
  }
  visit(source);
  return {
    issues,
    uses,
    tokens,
    exports: exports.filter((name) => /^[A-Z]/.test(name)),
  };
}

// Evaluate the entire palette after simultaneous edits, including hover and the page background.
const pairs = [
  ["검색 버튼", "ink", "button-surface"],
  ["버튼 호버", "ink", "button-hover"],
  ["검색 입력", "ink", "white"],
  ["검색 레이블", "muted", "paper"],
  ["본문", "ink", "paper"],
];
export function audit(files) {
  const issues = [],
    uses = [],
    tokens = {},
    components = [];
  for (const [file, text] of files) {
    const data = auditFile(file, text);
    issues.push(...data.issues);
    uses.push(...data.uses);
    Object.assign(tokens, data.tokens);
    if (file.startsWith("src/components/"))
      for (const name of data.exports) components.push({ name, file });
  }
  const contrasts = [];
  for (const [element, fg, bg] of pairs) {
    const foreground = tokens["color-" + fg],
      background =
        bg === "white" ? { value: "#ffffff" } : tokens["color-" + bg];
    if (
      !foreground ||
      !background ||
      ![foreground, background].every((t) => /^#[0-9a-f]{6}$/i.test(t.value))
    )
      continue;
    const ratio = contrastRatio(foreground.value, background.value);
    contrasts.push({ element, fg, bg, ratio });
    if (ratio < 4.5)
      issues.push({
        file: "src/app/globals.css",
        line: background.line ?? foreground.line,
        rule: "contrast",
        value: element + " " + ratio.toFixed(2) + ":1",
        level: "error",
      });
  }
  const palette = Object.entries(tokens).filter(([key]) =>
    key.startsWith("color-"),
  );
  for (const issue of issues) {
    if (issue.rule !== "color") continue;
    const match = palette.find(
      ([, token]) => token.value.toLowerCase() === issue.value,
    );
    if (match) issue.suggestion = "var(--" + match[0] + ")";
  }
  return { issues, uses, tokens, contrasts, components };
}

export function metrics({ issues, uses }) {
  const counts = {};
  for (const { name } of uses) counts[name] = (counts[name] ?? 0) + 1;
  const duplicates = issues.filter(
    (i) => i.rule === "pill" || i.rule === "search",
  );
  const controls = uses.filter((u) =>
    ["PillButton", "PillLink", "ArticlesArchiveSearch"].includes(u.name),
  ).length;
  return {
    counts: Object.fromEntries(
      Object.entries(counts).sort(([a], [b]) => (a < b ? -1 : 1)),
    ),
    files: new Set(uses.map((u) => u.file)).size,
    instances: uses.length,
    controls,
    duplicates: duplicates.length,
    colors: issues.filter((i) => i.rule === "color").length,
    contrastFailures: issues.filter((i) => i.rule === "contrast").length,
  };
}
