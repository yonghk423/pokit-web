export const sources = {
  app: "POKIT · iOS",
  web: "POKIT Story · 웹",
  search: "POKIT Story · 검색",
} as const;
export type Source = keyof typeof sources;
export const sourceIds = Object.keys(sources) as Source[];
export const trafficPeriods = [1, 30, 90, 180] as const;
export type TrafficPeriod = (typeof trafficPeriods)[number];
export const periods = [1, 7, 28, 30, 90, 180] as const;
export const periodLabel = (n: number) =>
  n === 1 ? "하루" : n % 30 === 0 ? n / 30 + "개월" : n + "일";
export type Period = (typeof periods)[number];
export const metrics = {
  appActive: ["app", "활성 사용자", "명", "기간 내 고유 활성 사용자 수"],
  appNew: ["app", "신규 사용자", "명", "앱을 처음 실행한 사용자 수"],
  webActive: ["web", "활성 사용자", "명", "기간 내 고유 활성 사용자 수"],
  clicks: ["search", "검색 클릭", "회", "Google 웹 검색 결과에서 클릭한 횟수"],
  appViews: ["app", "화면 조회", "회", "반복 조회 포함"],
  appSessions: ["app", "세션", "회", "시작된 세션 수"],
  webNew: ["web", "신규 사용자", "명", "처음 방문한 사용자 수"],
  webViews: ["web", "페이지 조회", "회", "반복 조회 포함"],
  webSessions: ["web", "세션", "회", "시작된 세션 수"],
  impressions: [
    "search",
    "검색 노출",
    "회",
    "Google 웹 검색 결과에 노출된 횟수",
  ],
  ctr: ["search", "검색 클릭률", "%", "총클릭 수 ÷ 총노출 수"],
  position: [
    "search",
    "평균 게재순위",
    "위",
    "노출 수로 가중한 순위 · 낮을수록 좋음",
  ],
  japan: ["search", "일본 검색 클릭", "회", "검색 국가가 일본인 클릭 수"],
} as const;
export type Id = keyof typeof metrics;
export const ids = Object.keys(metrics) as Id[];
export type Setting = {
  id: Id;
  visible: boolean;
  alert: boolean;
  priority: number;
  threshold: number;
  minimum: number;
  chart: "line" | "bar";
};
export type Settings = { app: string; web: string; widgets: Setting[] };
export function defaults(): Settings {
  return {
    app: "",
    web: "",
    widgets: ids.map((id, i) => ({
      id,
      visible: i < 4,
      alert: i < 4,
      priority: i < 4 ? 4 : 2,
      threshold: id === "ctr" ? 0.5 : 20,
      minimum: id === "ctr" || id === "position" ? 0 : 10,
      chart: "line",
    })),
  };
}
export type Point = { date: string; value: number | null };
export type Rank = {
  title: string;
  unit: string;
  rows: { label: string; value: number }[];
};
export type Series = {
  points: Point[];
  totals?: Partial<Record<Period, [number | null, number | null]>>;
};
export type Snapshot = {
  source: Source;
  property: string;
  checked: string;
  error?: string;
  warning?: string;
  success?: string;
  end?: string;
  zone?: string;
  data: Partial<Record<Id, Series>>;
  ranks: Rank[];
  traffic?: import("./traffic").Traffic;
};
export type Evidence = {
  id: Id;
  end: string;
  zone: string;
  period: Period;
  points: Point[];
  value: number | null;
  previous: number | null;
  change: number | null;
};
export type Report = { day: string; time: string; alerts: Evidence[] };
export type Board = {
  visitor?: boolean;
  settings: Settings;
  snapshots: Partial<Record<Source, Snapshot>>;
  reports: Report[];
  google: boolean;
  scheduled: boolean;
};
export function dateIn(zone: string, date = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: zone,
  }).format(date);
}
export function shift(day: string, n: number) {
  return new Date(Date.parse(day + "T00:00:00Z") + 86400000 * n)
    .toISOString()
    .slice(0, 10);
}
export function range(end: string, period: Period) {
  return period === 1 ? end : shift(end, 1 - period) + " – " + end.slice(5);
}
export function total(
  id: Id,
  points: Point[],
  data: Snapshot["data"],
): number | null {
  if (!points.length || points.some((p) => p.value === null)) return null;
  if (id === "ctr" || id === "position") {
    let weighted = 0,
      weight = 0;
    for (const p of points) {
      const impressions = data.impressions?.points.find(
        (row) => row.date === p.date,
      )?.value;
      if (impressions == null) return null;
      weighted += p.value! * impressions;
      weight += impressions;
    }
    return weight ? weighted / weight : null;
  }
  return points.reduce((sum, p) => sum + p.value!, 0);
}
export function evidence(
  snapshot: Snapshot | undefined,
  id: Id,
  period: Period,
): Evidence | undefined {
  const series = snapshot?.data[id];
  if (!snapshot?.end || !series) return;
  const points = series.points.slice(-2 * period);
  // Older snapshots only covered 56 days. Keep both chart windows aligned.
  if (points.length < 2 * period) {
    const missing = 2 * period - points.length;
    const end = snapshot.end;
    points.unshift(
      ...Array.from({ length: missing }, (_, i) => ({
        date: shift(end, i + 1 - 2 * period),
        value: null,
      })),
    );
  }
  const pair = series.totals?.[period];
  const sum = (slice: Point[]) =>
    slice.length === period ? total(id, slice, snapshot.data) : null;
  const useTotal =
    period !== 1 && (pair || id === "appActive" || id === "webActive");
  const value = useTotal ? (pair?.[0] ?? null) : sum(points.slice(-period));
  const previous = useTotal
    ? (pair?.[1] ?? null)
    : sum(points.slice(0, -period));
  const change =
    value == null || previous == null
      ? null
      : id === "ctr"
        ? value - previous
        : previous
          ? ((value - previous) * 100) / previous
          : null;
  return {
    id,
    period,
    points,
    zone: snapshot.zone ?? "",
    end: snapshot.end,
    value,
    previous,
    change,
  };
}
export function format(id: Id, value: number | null | undefined) {
  return value == null
    ? "—"
    : value.toLocaleString("ko-KR", { maximumFractionDigits: 2 }) +
        metrics[id][2];
}
export function delta(fact: Evidence) {
  const { id, value, previous, change } = fact;
  if (value === null || previous === null) return "비교 자료 부족";
  if (change === null)
    return "이전 " + format(id, 0) + " → " + format(id, value);
  return (
    (change > 0 ? "+" : "") +
    change.toLocaleString("ko-KR", { maximumFractionDigits: 2 }) +
    (id === "ctr" ? "%p" : "%")
  );
}
export function stale(snapshot: Snapshot, now = new Date()) {
  return (
    !snapshot.end ||
    snapshot.end <
      shift(
        dateIn(snapshot.zone || "Asia/Seoul", now),
        snapshot.source === "search" ? -5 : -2,
      )
  );
}
