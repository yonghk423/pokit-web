import tokens from "../../public/downloads/pokit-web.tokens.json";
import usage from "./token-usage.json";
import { references } from "./references";
import { contrastRatio } from "./contrast";

export const colors = tokens.color;
export type Color = keyof typeof colors;
export const colorNames = Object.keys(colors) as [Color, ...Color[]];
export const searchRoles = {
  "button-surface": "검색 버튼 배경",
  brand: "버튼 포인트",
  ink: "검색어 글자",
  muted: "검색 레이블",
};
export type SearchColor = keyof typeof searchRoles;
export type Proposal = { token: SearchColor; hex: string };
export function isSearchColor(value: string): value is SearchColor {
  return Object.hasOwn(searchRoles, value);
}

export function proposalFor(name: unknown, hex: unknown): Proposal | null {
  if (
    typeof name !== "string" ||
    !isSearchColor(name) ||
    typeof hex !== "string" ||
    !/^[a-f\d]{6}$/i.test(hex)
  )
    return null;
  return { token: name, hex: "#" + hex.toUpperCase() };
}

export function designPath(token: Color, hex?: string) {
  const params = new URLSearchParams({ token });
  if (hex) params.set("hex", hex.slice(1));
  return "/ko/ai-infra/design-system?" + params;
}

export function proposalParams(proposal: Proposal) {
  return new URLSearchParams({
    token: proposal.token,
    hex: proposal.hex.slice(1),
  });
}

// Walk reverse imports breadth-first. Keep a shortest path for each component,
// including components that consume a token through another component.
export function tokenImpact(token: Color) {
  const paths = new Map<string, string[]>();
  const modules: [string, { colors: string[]; imports: string[] }][] =
    Object.entries(usage);
  for (const [id, entry] of modules) {
    if (entry.colors.includes(token)) paths.set(id, [id]);
  }
  for (const [child, path] of paths) {
    for (const [id, entry] of modules) {
      if (!paths.has(id) && entry.imports.includes(child))
        paths.set(id, [...path, id]);
    }
  }

  return [...paths].map(([id, path]) => {
    const ref = references[id];
    return {
      id,
      label: ref.label,
      path,
      source: `src/components/${ref.file}.tsx`,
      docs:
        "/storybook/index.html?path=/docs/" +
        encodeURIComponent(ref.id + "--docs"),
      check: ref.check,
    };
  });
}

export const moduleCount = Object.keys(usage).length;

export function searchContrast(token: Color, hex: string) {
  if (!isSearchColor(token) || token === "brand") return [];
  const color = (name: Color) =>
    name === token ? hex : colors[name].$value.hex;
  const pairs = [
    { element: "검색 버튼", text: "ink", background: "button-surface" },
    { element: "입력값", text: "ink", background: "white" },
    { element: "레이블", text: "muted", background: "paper" },
  ] as const;
  return pairs
    .filter((pair) => pair.text === token || pair.background === token)
    .map((pair) => {
      const text = color(pair.text);
      const background =
        pair.background === "white" ? "#FFFFFF" : color(pair.background);
      const ratio = contrastRatio(text, background);
      return {
        element: pair.element,
        text,
        background,
        ratio: Number(ratio.toFixed(2)),
        meetsNormalTextAA: ratio >= 4.5,
      };
    });
}
