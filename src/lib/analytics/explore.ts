import type { Point, Source } from "./model";
export const views = {
  trend: "추세 비교",
  calendar: "활동 달력",
  tree: "콘텐츠",
  flow: "유입 경로",
  network: "검색어 관계",
  map: "세계 지도",
};
export type View = keyof typeof views;
export type Pair = { from: string; to: string; value: number };
export type Plan = { source: Source; view: View; days: number };
export type Exploration = Plan & {
  start: string;
  end: string;
  zone: string;
  points: Point[];
  pages: Pair[];
  flows: Pair[];
  countries: Pair[];
  terms: Pair[];
  warning: boolean;
  ai: boolean;
  insight?: string;
  highlight?: string;
};
export function spikes(points: Point[]) {
  return points.flatMap(({ date, value }, i) => {
    const prior = points
      .slice(Math.max(i - 7, 0), i)
      .flatMap((p) => (p.value === null ? [] : [p.value]));
    if (value === null || prior.length < 4) return [];
    const avg = prior.reduce((a, b) => a + b, 0) / prior.length;
    const sd = Math.sqrt(
      prior.reduce((a, b) => a + (b - avg) ** 2, 0) / prior.length,
    );
    return value - avg >= Math.max(2, sd * 2, avg * 0.3)
      ? [{ date, value, avg }]
      : [];
  });
}
export function interpret(q: string, base: Plan): Plan {
  const source = /검색|키워드|노출/.test(q)
    ? "search"
    : /스토리|웹|story/i.test(q)
      ? "web"
      : /앱|pokit/i.test(q)
        ? "app"
        : base.source;
  const view: View = /관계|네트워크|키워드|검색어/.test(q)
    ? "network"
    : /나라|국가|지도/.test(q)
      ? "map"
      : /경로|채널|흐름/.test(q)
        ? "flow"
        : /달력|히트맵|요일/.test(q)
          ? "calendar"
          : /콘텐츠|페이지|화면/.test(q)
            ? "tree"
            : "trend";
  const match = q.match(/(\d+)\s*(개월|주|일|달)/);
  const days = match
    ? Number(match[1]) * (match[2] === "주" ? 7 : match[2] === "일" ? 1 : 30)
    : base.days;
  return {
    source: view === "network" ? "search" : source,
    view,
    days: Math.max(1, Math.min(90, days)),
  };
}
