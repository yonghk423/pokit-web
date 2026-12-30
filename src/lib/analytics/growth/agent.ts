import { evidence, shift, type Board } from "../model";
import { engines, recommendationWindow, type Growth } from "./model";
import { evaluate, type Traffic } from "./strategy";

export const labels = {
  active: "iOS 활성 사용자",
  newUsers: "iOS 신규 사용자",
  clicks: "검색 클릭",
  store: "스토어 이동률",
  geo: "AI 추천율",
};
export type Goal = keyof typeof labels;
export const defaults = {
  active: 20,
  newUsers: 30,
  clicks: 50,
  store: 5,
  geo: 20,
};
export type Targets = Record<Goal, number>;
export function progress(
  g: Growth,
  b: Board,
  traffic: Traffic,
  targets: Targets,
) {
  const end = g.work.at(-1)!.date;
  const rec = engines
    .slice(0, 2)
    .map((k) => recommendationWindow(g.work, k, shift(end, -27), 28));
  const count = rec.reduce((s, r) => s + r.measured, 0);
  const month = evaluate(g).month;
  return (Object.keys(labels) as Goal[]).map((id) => {
    const metric = id === "active" ? "appActive" : "appNew";
    const a = b.snapshots.app;
    const stats =
      a && !a.error && !a.warning ? evidence(a, metric, 28) : undefined;
    const value =
      id === "geo"
        ? count
          ? (100 * rec.reduce((s, r) => s + r.yes, 0)) / count
          : null
        : id === "store"
          ? traffic.visits && traffic.store != null
            ? (100 * traffic.store) / traffic.visits
            : null
          : id === "clicks"
            ? (month.now?.clicks ?? null)
            : (stats?.value ?? null);
    const prev =
      id === "clicks"
        ? month.prev?.clicks
        : id === "active" || id === "newUsers"
          ? stats?.previous
          : null;
    const rate =
      prev != null
        ? value != null && prev > 0
          ? (100 * (value - prev)) / prev
          : null
        : id === "geo" || id === "store"
          ? value
          : null;
    return {
      id,
      value,
      prev: prev ?? null,
      rate,
      target: targets[id],
      attainment: rate == null ? null : (100 * rate) / targets[id],
    };
  });
}
export const toolNames = {
  searchPages: "유입 페이지",
  searchCountry: "검색 국가",
  webDevice: "웹 기기",
  webCountry: "웹 국가",
  appVersion: "앱 버전",
  appDevice: "앱 기기",
  inspectGuide: "가이드 색인",
  inspectApp: "다국어 앱 색인",
};
export type Tool = keyof typeof toolNames;
export type IndexCheck = {
  path: string;
  status: string;
  coverage: string;
  crawled: string | null;
  robots: string;
  fetch: string;
  canonical: boolean | null;
};
export type MapCheck = {
  path: string;
  pending: boolean;
  errors: number;
  warnings: number;
  last: string | null;
  submitted: number | null;
};
export type Trace = {
  tool: Tool;
  ok: boolean;
  rows: { label: string; value: number; before: number | null }[];
};
export const actions = {
  investigate: "유입 경로 점검",
  refresh: "기존 글 보강",
  discover: "새 주제 조사",
  repair: "색인 장애 점검",
  hold: "추가 수정 보류",
};
export const proposals = {
  none: "검토 요청 없음",
  cta: "다운로드 버튼 배치 실험",
  product: "앱 기능 개선 검토",
  technical: "색인 설정 변경 검토",
};
export type Decision = {
  priority: Goal;
  action: keyof typeof actions;
  summary: string;
  reason: string;
  experiment: string;
  stop: string;
  proposal: keyof typeof proposals;
  request: string;
  memory: string;
};
export type Run = {
  outcomes: ReturnType<typeof outcomes>;
  model: string;
  date: string;
  time: string;
  end: string;
  target: string;
  metrics: ReturnType<typeof progress>;
  sitemaps: MapCheck[] | null;
  checks: IndexCheck[];
  traces: Trace[];
  selected: boolean;
  decision: Decision;
  ai: boolean;
  prior: string | null;
  visits: number | null;
  store: number | null;
  guide: string | null;
  issues: number;
};
export type AgentState = {
  today: ReturnType<typeof import("./activity").dailyActivity>;
  runs: Run[];
  targets: Targets;
  configured: boolean;
  votes: Record<string, "approve" | "reject">;
};
export function summarize(r: Run) {
  return {
    date: r.date,
    action: r.decision.action,
    priority: r.decision.priority,
    issues: r.issues,
    ai: r.ai,
    goalProgress: r.metrics.map((m) => ({
      id: m.id,
      rate: m.rate,
      target: m.target,
    })),
    tools: r.traces.map((t) => ({
      tool: t.tool,
      ok: t.ok,
      rows: t.rows.map(({ value, before }, i) => ({ group: i, value, before })),
    })),
    index: r.checks.map((c) => c.status),
  };
}
export function pathsFor(day: string, slugs: string[]) {
  const locales = ["ko", "en", "ja", "zh-TW"];
  const i = Math.floor(Date.parse(day) / 86400000) % 4;
  return [
    ...new Set([
      "/ko/app",
      "/" + locales[i] + "/app",
      ...slugs
        .filter((s) => /^daylight-[a-z0-9-]+$/.test(s))
        .slice(0, 2)
        .map((s) => "/ko/articles/" + s),
    ]),
  ];
}

// Link a result only to the executed work date, not to the later date on
// which the numbers were read. Do not count repeated rolling reports twice.
export function outcomes(g: Growth, runs: Run[]) {
  return runs.slice(0, 30).map((run) => {
    const day = run.target;
    const verified = g.audits?.["audit-geo:" + day]?.result;
    const applied = g.receipts?.["receipt-geo:" + day] === "applied";
    const points = [7, 28].map((days) => {
      const row = g.plans
        ?.flatMap((p) => p.evidence)
        .find((v) => v.date === day && v.days === days);
      return {
        days,
        status: row?.verdict ?? "측정 대기",
        clickChange:
          verified === "confirmed" && applied && row?.verdict.startsWith("클릭")
            ? row.delta
            : null,
      };
    });
    return {
      day,
      action: run.decision.action,
      applied,
      verified: verified ?? "미확인",
      points,
    };
  });
}
export function shouldPause(
  rows: ReturnType<typeof outcomes>,
  action: Decision["action"],
) {
  if (action !== "refresh" && action !== "discover") return false;
  const completed = rows
    .filter((r) => r.action === action)
    .map((r) => r.points.findLast((p) => p.clickChange != null)?.clickChange)
    .filter((v) => v != null);
  return completed.length >= 2 && completed.slice(0, 2).every((v) => v < 0);
}
