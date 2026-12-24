import type { archiveReviewTargets } from "@/lib/ai/archive-review";
import { colors, type SearchColor } from "@/design-system/impact";

export type Targets = ReturnType<typeof archiveReviewTargets>;
export type Surface = "live" | "storybook";

export const checks = {
  color: "색상 토큰",
  width: "화면 너비",
  query: "검색어",
  filters: "분류 및 정렬",
  reset: "초기화 링크",
  label: "레이블 연결",
  layout: "가로 넘침",
};

export type Check = keyof typeof checks;
export const checkNames = Object.keys(checks) as Check[];
export type Measurement = Record<Check, string>;

function filters(category: string | null, sort: string | null) {
  return [
    category || "전체",
    sort === "oldest"
      ? "오래된순"
      : sort === "newest" || !sort
        ? "최신순"
        : sort,
  ].join(" · ");
}

export function expectedState(targets: Targets, width: number): Measurement {
  const state = targets.startingState;
  return {
    color: colors[targets.proposal?.token ?? "button-surface"].$value.hex,
    width: width + "px",
    query: state.query,
    filters: filters(state.category, state.sort),
    reset: state.query ? "조건 유지" : "숨김",
    label: "검색",
    layout: "0px",
  };
}

function resetState(form: HTMLFormElement, state: Targets["startingState"]) {
  const reset = form.querySelector<HTMLAnchorElement>("a[href]");
  if (!reset?.getClientRects().length) return "숨김";
  const { pathname, searchParams, origin } = new URL(reset.href);
  const expected = new URLSearchParams();
  if (state.category) expected.set("category", state.category);
  if (state.sort === "oldest") expected.set("sort", state.sort);
  searchParams.sort();
  return origin === location.origin &&
    pathname === "/ko/articles" &&
    searchParams.toString() === expected.toString()
    ? "조건 유지"
    : "경로 또는 조건 변경";
}

// Read only this search form. Neither free text nor article content is sent to the MCP server.
function renderedColor(
  input: HTMLInputElement,
  form: HTMLFormElement,
  token: SearchColor,
) {
  const button = form.querySelector("button[type=submit]");
  const target = {
    "button-surface": button,
    brand: button?.querySelector("span"),
    ink: input,
    muted: input.labels?.[0],
  }[token];
  if (!target) return "요소 없음";
  const style = getComputedStyle(target);
  const color =
    token === "ink" || token === "muted" ? style.color : style.backgroundColor;
  const channels = color.match(/^rgb\((\d+), (\d+), (\d+)\)$/);
  return channels
    ? "#" +
        channels
          .slice(1)
          .map((n) => Number(n).toString(16).padStart(2, "0"))
          .join("")
          .toUpperCase()
    : color;
}

export function inspectSearch(
  doc: Document,
  targets: Targets,
): Measurement | null {
  const fields = doc.querySelectorAll<HTMLInputElement>(
    'input[data-pokit-pin-anchor="archive-search-input"]',
  );
  const input = fields[0];
  const form = input?.form;
  if (
    fields.length !== 1 ||
    !form ||
    !input.getClientRects().length ||
    !doc.defaultView
  )
    return null;
  const data = new FormData(form);
  const category = data.get("category")?.toString() ?? null;
  const sort = data.get("sort")?.toString() ?? null;
  const root = doc.documentElement;
  const overflow = Math.max(
    0,
    root.scrollWidth - root.clientWidth,
    form.scrollWidth - form.clientWidth,
  );
  return {
    color: renderedColor(
      input,
      form,
      targets.proposal?.token ?? "button-surface",
    ),
    width: doc.defaultView.innerWidth + "px",
    query: input.value,
    filters: filters(category, sort),
    reset: resetState(form, targets.startingState),
    label: input.labels?.[0]?.textContent?.trim() || "연결 안 됨",
    layout: overflow + "px",
  };
}
