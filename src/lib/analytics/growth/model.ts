import { shift } from "../model";
export type Answer = boolean | null;
export type Probe = { question: string; google: Answer; chat: Answer };
export type GeminiProbe = {
  question: string;
  recommended: Answer;
  citations: string[];
  citationStatus: "확인" | "출처 없음" | "URL 미확인" | "미측정";
  reason?: string;
};
export type Milestone = {
  date: string;
  title: string;
  summary: string;
  slug?: string;
};
export type Job = "seo" | "geo" | "extra" | "gemini";
export type Execution = {
  state: "done" | "partial" | "failed" | "running";
  time?: string;
};
export type Work = {
  milestone?: Milestone;
  historical?: boolean;
  runs?: string[];
  executions?: Partial<Record<Job, Execution>>;
  date: string;
  // published refers only to an archived blog post with an original URL.
  published: boolean;
  source?: "infra";
  title: string;
  summary: string;
  created: number | null;
  updated: number | null;
  guides: string[];
  fixed: Probe[];
  extra: Probe[];
  gemini?: GeminiProbe[];
  checks: Probe[];
  facts: string[];
};
export function recorded(work: Work) {
  return work.source === "infra" || work.published;
}
export type Count = {
  clicks: number;
  impressions: number;
  position: number | null;
};
export type Daily = Record<string, Count>;
export type Reading = {
  date: string;
  end: string;
  total: { now: Count | null; prev: Count | null };
  app: { now: Count | null; prev: Count | null };
};
export type History = {
  site: Daily;
  app: Daily;
  guides: Record<string, Daily>;
};
export type AiSessions = { sessions: number; store: number | null };
export type AiTraffic = {
  chatTotals?: {
    end: string;
    windows: Record<import("../model").TrafficPeriod, AiSessions>;
  };
  chat: Record<string, AiSessions>;
  google: Record<string, { impressions: number; clicks: number }>;
  chatChecked?: string;
  storeChecked?: string;
  googleChecked?: string;
};
export type Growth = History & {
  aiTraffic?: AiTraffic;
  audits?: Record<string, import("./audit").Audit>;
  health?: SearchHealth;
  work: Work[];
  seo: Reading[];
  searchLive: boolean;
};
export const engines = ["google", "chat", "extra"] as const;
export type Engine = (typeof engines)[number];
export const engineNames = {
  google: "Google AI Mode",
  chat: "ChatGPT Search",
  extra: "ChatGPT 별도 7문항",
};
export function sample(w: Work, key: Engine) {
  const answers =
    key === "extra" ? w.extra.map((p) => p.chat) : w.fixed.map((p) => p[key]);
  const n = answers.filter((a) => a !== null).length;
  const yes = answers.filter(Boolean).length;
  return { yes, n, rate: n ? (100 * yes) / n : null };
}
export function span(daily: Daily, start: string, n: number) {
  const rows = Array.from(
    { length: n },
    (_, i) => daily[shift(start, i)],
  ).filter(Boolean);
  const clicks = rows.reduce((a, r) => a + r.clicks, 0),
    impressions = rows.reduce((a, r) => a + r.impressions, 0);
  const position =
    impressions && rows.every((r) => !r.impressions || r.position != null)
      ? rows.reduce((a, r) => a + r.impressions * (r.position ?? 0), 0) /
        impressions
      : null;
  return {
    count: rows.length,
    value: rows.length ? { clicks, impressions, position } : null,
  };
}
export function compare(daily: Daily, date: string, n: number) {
  const before = span(daily, shift(date, -n), n);
  const after = span(daily, shift(date, 1), n);
  return { before, after, complete: before.count === n && after.count === n };
}
export function percent(m: Count | null) {
  return m && m.impressions ? (100 * m.clicks) / m.impressions : null;
}
export function dayRange(start: string, end: string) {
  const out: string[] = [];
  for (let day = start; day <= end; day = shift(day, 1)) out.push(day);
  return out;
}

export function recommendationWindow(
  work: Work[],
  key: Engine,
  start: string,
  n: number,
) {
  const end = shift(start, n - 1);
  const rows = work
    .filter((w) => w.date >= start && w.date <= end)
    .map((w) => sample(w, key));
  const measured = rows.reduce((a, b) => a + b.n, 0);
  const yes = rows.reduce((a, b) => a + b.yes, 0);
  return {
    yes,
    measured,
    expected: n * (key === "extra" ? 7 : 6),
    rate: measured ? (100 * yes) / measured : null,
  };
}

export type SearchHealth = {
  date: string;
  end: string;
  checks: import("./inspection").IndexCheck[];
  sitemaps: import("./inspection").MapCheck[] | null;
  visits: number | null;
  store: number | null;
};

export const performanceLabels = {
  impressions: "검색 노출",
  clicks: "검색 클릭",
  google: "Google AI 추천율",
  chat: "ChatGPT 추천율",
} as const;
export type PerformanceKey = keyof typeof performanceLabels;
export function performanceSeries(
  data: Growth,
  key: PerformanceKey,
  days: string[],
) {
  const work = new Map(data.work.map((w) => [w.date, w]));
  return days.map((day) => {
    if (key === "clicks" || key === "impressions")
      return { day, value: data.site[day]?.[key] ?? null };
    const w = work.get(day);
    return { day, value: w ? sample(w, key).rate : null };
  });
}
export function performance(
  data: Growth,
  key: PerformanceKey,
  end: string,
  n: number,
) {
  const range = (last: string) => {
    const start = shift(last, 1 - n);
    if (key === "clicks" || key === "impressions") {
      const result = span(data.site, start, n);
      return {
        value: result.count === n ? (result.value?.[key] ?? null) : null,
        complete: result.count === n,
        caption: result.count + "/" + n + "일 집계",
      };
    }
    const s = recommendationWindow(data.work, key, start, n);
    return {
      value: s.rate,
      complete: s.measured === s.expected,
      caption: s.measured
        ? s.measured + "건 중 " + s.yes + "건 추천"
        : "미측정",
    };
  };
  const now = range(end),
    before = range(shift(end, -n));
  const series = performanceSeries(data, key, dayRange(shift(end, 1 - n), end));
  const rate = key === "google" || key === "chat";
  const diff =
    !now.complete ||
    !before.complete ||
    now.value == null ||
    before.value == null
      ? null
      : rate
        ? now.value - before.value
        : before.value
          ? (100 * (now.value - before.value)) / before.value
          : null;
  return { now, before, diff, rate, series };
}
