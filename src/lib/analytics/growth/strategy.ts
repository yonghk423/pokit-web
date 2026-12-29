import { shift } from "../model";
import {
  compare,
  span,
  percent,
  engines,
  recommendationWindow,
  type Growth,
  type Count,
} from "./model";
export type Opportunity = Count & { label: string };
export type Traffic = {
  visits: number | null;
  store: number | null;
  event: "store" | "outbound" | null;
};
export const tactics = {
  title: "검색 제목과 설명 점검",
  answer: "첫 문단의 질문과 답변 보강",
  links: "연관 가이드 연결",
  measure: "추가 관찰과 재검증",
};
export type Decision = {
  tactic: keyof typeof tactics;
  choice: number;
  assessment: string;
  hypothesis: string;
  seo: string;
  geo: string;
  extra: string;
  topic: string;
  weekly: string;
  change: string;
};
export function evaluate(
  g: Growth,
  totals: Record<string, { before: Count; after: Count }> = {},
) {
  const end = Object.keys(g.site).sort().at(-1)!;
  const period = (n: number) => {
    const before = span(g.site, shift(end, 1 - 2 * n), n),
      now = span(g.site, shift(end, 1 - n), n);
    return {
      prev: before.count === n ? before.value : null,
      now: now.count === n ? now.value : null,
    };
  };
  const events = g.work.filter(
    (w) => w.published && (w.created ?? 0) + (w.updated ?? 0) > 0,
  );
  const results = events
    .slice()
    .reverse()
    .flatMap((w) =>
      [7, 28].map((days) => {
        const site = compare(g.site, w.date, days);
        const pages = w.guides.map((slug) => ({
          slug,
          stats: compare(g.guides[slug] ?? {}, w.date, days),
        }));
        const page = pages.length === 1 ? pages[0] : null;
        const measurement = page?.stats ?? site;
        const pair = page ? totals[w.date + ":" + days] : undefined;
        const before =
            pair?.before ??
            (measurement.complete ? measurement.before.value : null),
          after =
            pair?.after ??
            (measurement.complete ? measurement.after.value : null);
        const delta = before && after ? after.clicks - before.clicks : null;
        const overlap =
          w.guides.length === 0 ||
          events.some(
            (other) =>
              other.date !== w.date &&
              other.date >= shift(w.date, -days) &&
              other.date <= shift(w.date, days) &&
              w.guides.some((slug) => other.guides.includes(slug)),
          );
        const verdict =
          shift(w.date, days) > end
            ? "기간 대기"
            : delta === null
              ? "기록 부족"
              : !page
                ? "사이트 참고"
                : overlap
                  ? "작업 겹침"
                  : Math.min(before!.impressions, after!.impressions) < 20
                    ? "표본 부족"
                    : delta > 0
                      ? "클릭 증가"
                      : delta < 0
                        ? "클릭 감소"
                        : "클릭 유지";
        return {
          date: w.date,
          days,
          verdict,
          before,
          after,
          slug: page?.slug ?? null,
          delta,
          site: site.complete
            ? { prev: site.before.value, now: site.after.value }
            : null,
        };
      }),
    );
  const last = g.work.at(-1)?.date ?? end;
  return {
    end,
    week: period(7),
    month: period(28),
    results,
    geo: engines.map((key) => ({
      key,
      now: recommendationWindow(g.work, key, shift(last, -6), 7),
      prev: recommendationWindow(g.work, key, shift(last, -13), 7),
    })),
  };
}
export type Evaluation = ReturnType<typeof evaluate>;
export type Plan = {
  date: string;
  target: string;
  end: string;
  decision: Decision;
  opportunities: Opportunity[];
  traffic: Traffic;
  week: Evaluation["week"];
  month: Evaluation["month"];
  geo: Evaluation["geo"];
  evidence: Evaluation["results"];
  alerts: string[];
  published: number;
  previous: string | null;
};
export function nextPlan(plans: Plan[], today: string) {
  return plans.find((p) => p.target === today && p.date === shift(today, -1));
}
export function findGaps(rows: Opportunity[]) {
  return rows
    .filter(
      (r) =>
        r.impressions >= 5 &&
        r.position != null &&
        r.position > 0 &&
        /^[\p{L}\p{M} ]{2,55}$/u.test(r.label),
    )
    .map((r) => ({
      ...r,
      score:
        (r.impressions * (1 - (percent(r) ?? 0) / 100)) /
        Math.sqrt(r.position!),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 15);
}
export function answerQuestion(q: string, p: Plan) {
  const d = p.decision;
  if (/전환|스토어|방문/.test(q))
    return (
      "Google 자연 검색 세션 " +
      (p.traffic.visits ?? "미측정") +
      " · App Store 이동 세션 " +
      (p.traffic.store ?? "미측정") +
      " · 설치 수는 알 수 없어요."
    );
  if (/키워드|검색어|기회/.test(q))
    return (
      p.opportunities
        .map((o) => o.label + " (" + o.impressions + "회 노출)")
        .slice(0, 5)
        .join(" · ") || "조건에 맞는 검색어가 없어요."
    );
  if (/주간|다음 주/.test(q)) return d.weekly;
  if (/왜|원인|이유/.test(q)) return "가설 · " + d.hypothesis;
  if (/추천|geo|챗지피티/i.test(q)) return d.extra;
  if (/내일|전략|우선|계획/.test(q)) return d.seo + " " + d.geo;
  if (/성과|평가|결과/.test(q)) return d.assessment;
  if (/클릭|노출|ctr|순위/i.test(q)) {
    const n = /28|한 달/.test(q) ? 28 : 7,
      { prev, now } = n === 7 ? p.week : p.month;
    const value = (r: Count) =>
      /클릭률|ctr/i.test(q)
        ? r.impressions
          ? percent(r)?.toFixed(2) + "%"
          : "—"
        : /순위/.test(q)
          ? r.position?.toFixed(2)
          : /노출/.test(q)
            ? r.impressions
            : r.clicks;
    return prev && now
      ? p.end +
          " 기준 · 직전 " +
          n +
          "일 " +
          (value(prev) ?? "—") +
          " → 최근 " +
          n +
          "일 " +
          (value(now) ?? "—")
      : "비교 자료 부족";
  }
  return "검색어, 클릭, 노출, 추천, 성과, 원인, 내일 계획 또는 주간 전략을 물어보세요.";
}
