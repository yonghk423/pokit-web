import type { Work, Probe, Reading, Milestone } from "./model";
export const jobs = { seo: "SEO", geo: "GEO", extra: "ChatGPT 별도 점검" };
export const states = {
  done: "완료",
  partial: "일부 완료",
  failed: "실패",
  running: "진행 중",
};
export function pending(date: string): Work {
  return {
    date,
    published: false,
    title: "아침 검색 점검",
    summary: "이 날짜의 공개 블로그 리포트는 아직 없어요.",
    created: null,
    updated: null,
    guides: [],
    fixed: [],
    extra: [],
    checks: [],
    facts: [],
  };
}
export function combine(
  work: Work[],
  seo: Reading[],
  logs: { id: string; payload: unknown }[],
  milestones: Milestone[] = [],
) {
  const days = new Map(work.map((w) => [w.date, { ...w }]));
  for (const r of seo) if (!days.has(r.date)) days.set(r.date, pending(r.date));
  for (const { id, payload } of logs) {
    const [kind, date] = id.split(":");
    const w: Work = days.get(date) ?? pending(date);
    if (kind === "extra") {
      const probes = payload as Probe[];
      if (probes.length) w.extra = probes;
    } else if (kind.startsWith("status-")) {
      const job = jobs[kind.slice(7) as keyof typeof jobs];
      const state = states[payload as keyof typeof states];
      if (job && state) w.runs = [...(w.runs ?? []), job + " " + state];
    }
    days.set(date, w);
  }
  for (const m of milestones) {
    const w = days.get(m.date);
    days.set(m.date, {
      ...(w ?? {
        ...pending(m.date),
        historical: true,
        title: m.title,
        summary: m.summary,
      }),
      milestone: m,
    });
  }
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
}
