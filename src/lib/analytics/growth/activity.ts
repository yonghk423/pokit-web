import { dateIn, delta, metrics, sources, type Report } from "../model";
import { actions, labels, type Run } from "./agent";
import type { Audit } from "./audit";
import type { Work } from "./model";
import { states } from "./morning";
import { tactics, type Plan } from "./strategy";
import type { Slot } from "../sanity";

const tasks = {
  seo: "SEO 검색 성과 분석",
  geo: "GEO 콘텐츠 개선",
  extra: "ChatGPT 추천 점검",
};
const checks = {
  confirmed: "검증 완료",
  partial: "일부 검증",
  different: "전략과 다름",
  unknown: "검증 자료 부족",
};
const receipts = {
  applied: "전략 반영 보고",
  skipped: "전략 미반영",
  read: "전략 수신",
};
export const activityKeys = (day: string) =>
  [
    "report",
    "strategy",
    "geo",
    ...Object.keys(tasks).flatMap((job) => [
      "status-" + job,
      "audit-" + job,
      "receipt-" + job,
    ]),
  ].map((key) => key + ":" + day);

export type Activity = {
  time: string;
  title: string;
  status: string;
  summary: string;
  evidence: string[];
  attention: boolean;
};
export function dailyActivity(rows: Slot[], day: string) {
  const entries: Activity[] = [];
  const find = (key: string) => rows.find((r) => r.id === key + ":" + day);
  function add(
    row: Slot,
    title: string,
    status: string,
    summary: string,
    evidence: string[] = [],
    attention = false,
  ) {
    const time = row.updated_at;
    if (
      !time ||
      !Number.isFinite(Date.parse(time)) ||
      dateIn("Asia/Seoul", new Date(time)) !== day
    )
      return;
    entries.push({ time, title, status, summary, evidence, attention });
  }
  const report = find("report");
  if (report) {
    const r = report.payload as Report;
    const changes = r.notes.map(
      ({ fact }) =>
        sources[metrics[fact.id][0]] +
        " " +
        metrics[fact.id][1] +
        " " +
        delta(fact),
    );
    add(
      report,
      "일일 지표 브리핑",
      r.ai ? "AI 분석" : "규칙 기반",
      changes.length
        ? "직전 7일 대비 " + changes.join(" · ")
        : "최근 7일의 지표를 직전 7일과 비교했어요.",
    );
  }
  for (const job of Object.keys(tasks) as (keyof typeof tasks)[]) {
    const row = find("status-" + job);
    if (!row) continue;
    const status = row.payload as keyof typeof states;
    if (!Object.hasOwn(states, status)) continue;
    const final = status === "done" || status === "partial";
    const audit = final
      ? (find("audit-" + job)?.payload as Audit | undefined)
      : undefined;
    const receipt = find("receipt-" + job)?.payload as keyof typeof receipts;
    const work =
      job === "geo" && final
        ? (find("geo")?.payload as Work | undefined)
        : undefined;
    const summary = work?.published
      ? work.summary
      : (audit?.facts?.[0] ??
        (status === "running"
          ? "작업을 시작했어요."
          : status === "failed"
            ? "작업이 완료되지 않았어요."
            : "추가 검증 기록이 없어요."));
    const evidence = audit?.facts.filter((f) => f !== summary) ?? [];
    const tags = [
      states[status],
      final && receipts[receipt],
      audit && checks[audit.result],
    ].filter(Boolean);
    add(
      row,
      tasks[job],
      tags.join(" · "),
      summary,
      evidence,
      status !== "done" ||
        receipt === "skipped" ||
        (!!audit && audit.result !== "confirmed"),
    );
  }
  const agent = find("agent");
  if (agent) {
    const r = agent.payload as Run;
    add(
      agent,
      "성장 목표 분석",
      r.ai ? "AI 제안" : "규칙 기반",
      labels[r.decision.priority] +
        " 우선 · " +
        r.target +
        " " +
        actions[r.decision.action],
      [r.decision.summary, r.decision.experiment],
    );
  }
  const strategy = find("strategy");
  if (strategy) {
    const p = strategy.payload as Plan;
    add(
      strategy,
      "다음 작업 전략 수립",
      p.mode === "ai" ? "AI 전략" : "규칙 기반",
      p.target + " · " + tactics[p.decision.tactic],
      [p.decision.seo, p.decision.geo, p.decision.extra].filter(Boolean),
    );
  }
  return {
    day,
    entries: entries.sort((a, b) => Date.parse(a.time) - Date.parse(b.time)),
  };
}
