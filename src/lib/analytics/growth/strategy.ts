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
  mode: "ai" | "rules";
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

// Keep planning available without external inference or when it fails.
export function measuredPlan({
  week,
  geo,
  evidence,
  opportunities,
  previous,
  published,
}: Pick<Plan, "week" | "geo" | "evidence" | "opportunities" | "published"> & {
  previous?: Plan;
}): Decision {
  const a = week.prev,
    b = week.now;
  const loss = evidence.filter((r) => r.verdict === "클릭 감소").length;
  const gain = evidence.filter((r) => r.verdict === "클릭 증가").length;
  const focus = opportunities[0];
  const tactic = loss
    ? "measure"
    : !focus
      ? "measure"
      : (focus.position ?? 100) > 10
        ? "links"
        : focus.clicks === 0
          ? "title"
          : "answer";
  const topic =
    focus && /독서|서재|책|book|read/i.test(focus.label)
      ? "읽은 책에 감상평을 남기고 다시 찾는 방법"
      : "사진과 날짜로 지난 일기를 다시 찾는 방법";
  const change = previous
    ? tactic === previous.decision.tactic
      ? "이전 우선순위를 유지해요."
      : "이전 계획의 " +
        tactics[previous.decision.tactic] +
        "에서 우선순위를 바꿨어요."
    : "첫 평가 결과예요.";
  return {
    tactic,
    choice: focus ? 0 : -1,
    topic,
    assessment:
      "단일 가이드 전후 비교에서 클릭 증가 " +
      gain +
      "건, 감소 " +
      loss +
      "건이에요. " +
      (gain + loss
        ? "같은 기간의 다른 변경도 확인해요."
        : "증감이 확인되지 않아 개별 작업 효과는 보류해요."),
    change:
      change +
      (tactic === "links"
        ? "상위 후보가 검색 결과 10위 밖에 있어요."
        : tactic === "title"
          ? "상위 후보의 노출이 클릭으로 이어지지 않았어요."
          : tactic === "answer"
            ? "이미 클릭이 있는 검색어의 답변을 점검해요."
            : "추가 관찰이 필요해요."),
    hypothesis:
      "검색 의도와 페이지 첫 문단이 다를 수 있어요. 검색어와 방문 페이지를 대조해요.",
    seo: "후보 검색어의 유입 페이지별 노출과 클릭을 직전 주와 대조해요.",
    geo:
      tactic === "measure"
        ? "기존 자료를 재점검하고 수정은 별도 근거가 있을 때만 진행해요."
        : tactics[tactic] + "을 우선 검토해요.",
    extra:
      "고정 질문의 추천과 출처를 따로 집계해요. 최근 ChatGPT 추천은 측정 " +
      geo[1].now.measured +
      "회 중 " +
      geo[1].now.yes +
      "회였어요.",
    weekly:
      "일주일 동안 리포트 " +
      published +
      "편을 발행했어요. " +
      (a && b
        ? "사이트 검색 클릭은 " +
          a.clicks +
          "회에서 " +
          b.clicks +
          "회로 변했어요. "
        : "") +
      "다음 주는 " +
      tactics[tactic] +
      " 후 같은 기간의 클릭과 추천을 비교해요.",
  };
}

// The model chooses the priority. Evidence constraints always take precedence
// over claims about attribution, prior decisions, or a successful experiment.
export function groundPlan(plan: Plan): Plan {
  const d = { ...plan.decision };
  const selected = plan.opportunities[d.choice];
  const eligible = plan.evidence.filter((r) => r.verdict.startsWith("클릭"));
  const { now, prev } = plan.week;
  if (!eligible.length) {
    d.assessment =
      (now && prev
        ? "사이트 검색 클릭은 직전 7일 " +
          prev.clicks +
          "회에서 최근 7일 " +
          now.clicks +
          "회로 변했어요. 노출은 " +
          prev.impressions +
          "회에서 " +
          now.impressions +
          "회로 변했어요. "
        : "") +
      "7일·28일 비교에서 단일 가이드의 효과를 판단할 근거는 아직 부족해요.";
    if (d.tactic === "measure") {
      d.hypothesis =
        "검색어별로 유입되는 페이지 구성이 바뀌면 클릭 수와 평균 순위가 다른 방향으로 움직일 수 있어요.";
      d.geo =
        "선택한 주제의 기존 가이드에서 질문에 바로 답하는 문단과 출처 링크를 확인해요. 단순 순위 변동만으로 제목을 바꾸지 않아요.";
      d.extra =
        "고정 질문은 유지하고 추천된 답변에서 공식 사이트와 App Store 인용을 따로 확인해요.";
    }
  }
  if (!plan.previous)
    d.change =
      "첫 평가라 이전 전략과 비교할 수 없어요." +
      (selected
        ? " 선택한 검색어는 28일간 " +
          selected.impressions +
          "회 노출되고 " +
          selected.clicks +
          "회 클릭됐어요."
        : "");
  return { ...plan, decision: d };
}
