import type {
  Work,
  Probe,
  Reading,
  Milestone,
  Job,
  Execution,
  GeminiProbe,
} from "./model";
export const jobs = {
  seo: "SEO",
  geo: "GEO",
  extra: "ChatGPT 별도 점검",
  gemini: "Gemini 웹 검색",
};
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
    summary: "이 날짜에 수집한 점검 결과와 작업 상태를 표시해요.",
    created: null,
    updated: null,
    guides: [],
    fixed: [],
    extra: [],
    checks: [],
    facts: [],
  };
}
// Only compare observations from the same day and questionnaire. A dedicated
// run (or a retry) defines the roster. Null means no observation, false is data.
export function mergeProbes(previous: Probe[], current: Probe[]): Probe[] {
  const key = (p: Probe) => p.question.trim().normalize("NFC");
  const answers = new Map<string, Probe>();
  for (const p of [...previous, ...current]) {
    const id = key(p);
    const prior = answers.get(id);
    answers.set(id, {
      question: p.question,
      google: p.google ?? prior?.google ?? null,
      chat: p.chat ?? prior?.chat ?? null,
    });
  }
  const roster = new Set(current.map(key));
  const original = new Set(previous.map(key));
  // A partial retry may contain only a subset of the same questions.
  const ids =
    roster.size < original.size && answers.size === original.size
      ? original
      : roster;
  return Array.from(ids, (id) => answers.get(id)!);
}

export function mergeGemini(previous: GeminiProbe[], current: GeminiProbe[]) {
  const saved = new Map(previous.map((p) => [p.question, p]));
  return current.map((row) => {
    const prior = saved.get(row.question);
    if (prior?.recommended == null) return row;
    if (row.recommended == null) return prior;
    // Keep each answer paired with its own sources, even on partial retries.
    if (
      row.citationStatus === "URL 미확인" &&
      (prior.citationStatus !== "URL 미확인" ||
        prior.citations.length > row.citations.length)
    )
      return prior;
    return row;
  });
}

export function combine(
  work: Work[],
  seo: Reading[],
  logs: { id: string; payload: unknown; updated_at?: string }[],
  milestones: Milestone[] = [],
) {
  const days = new Map(work.map((w) => [w.date, { ...w }]));
  for (const r of seo) if (!days.has(r.date)) days.set(r.date, pending(r.date));
  for (const { id, payload, updated_at } of logs) {
    const [kind, date] = id.split(":");
    const w: Work = days.get(date) ?? pending(date);
    if (kind === "extra") {
      const probes = payload as Probe[];
      if (probes.length) w.extra = mergeProbes(w.extra, probes);
    } else if (kind === "gemini") {
      w.gemini = payload as GeminiProbe[];
    } else if (kind.startsWith("status-")) {
      const key = kind.slice(7);
      if (
        Object.hasOwn(jobs, key) &&
        typeof payload === "string" &&
        Object.hasOwn(states, payload)
      ) {
        const job = key as Job;
        const state = payload as Execution["state"];
        const saved =
          updated_at && Number.isFinite(Date.parse(updated_at))
            ? new Date(Date.parse(updated_at) + 9 * 3600000).toISOString()
            : "";
        const time = saved.startsWith(date + "T")
          ? saved.slice(11, 16)
          : undefined;
        w.executions = { ...w.executions, [job]: { state, time } };
        w.runs = [
          ...(w.runs ?? []),
          (time ? time + " " : "") + jobs[job] + " " + states[state],
        ].sort();
      }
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
