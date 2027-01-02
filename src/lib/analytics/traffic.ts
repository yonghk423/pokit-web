import { google } from "./google";
import { shift, trafficPeriods, type TrafficPeriod } from "./model";

export type Country = {
  code: string;
  users: number;
  daily: Record<string, number>;
  hours: number[];
};
export type PageStat = { path: string; value: number; views?: number };
export type Referrer = {
  source: string;
  kind: "site" | "ai" | "direct" | "unknown";
  users: number;
  active: number;
  sessions: number;
  engaged: number;
  seconds: number;
  store: number | null;
  landings: PageStat[] | null;
  daily: Record<string, { sessions: number; users: number }> | null;
  dailyStore: Record<string, number> | null;
};
export type WindowStats = {
  users: number;
  organic: number;
  store: number;
  organicStore: number;
  daily: {
    date: string;
    users: number | null;
    store: number | null;
    organicStore: number | null;
  }[];
  countries: Country[];
  landings: PageStat[];
  engagement: PageStat[];
  frequent: PageStat[];
  storePages: PageStat[];
  organicPages: PageStat[];
  channels: { name: string; users: number }[];
  referrals?: { sites: Referrer[]; limited: boolean };
};
export type Traffic = {
  end: string;
  windows: Record<TrafficPeriod, WindowStats>;
};

const filter = (fieldName: string, value: string, matchType = "EXACT") => ({
  filter: { fieldName, stringFilter: { value, matchType } },
});
const organic = filter("sessionDefaultChannelGroup", "Organic Search");
// GA4 enhanced measurement and our own event can both fire on a single tap.
// Filter their union in Google and use totalUsers, never sum the event counts.
export const store = {
  orGroup: {
    expressions: [
      filter("eventName", "daylight_store_click"),
      {
        andGroup: {
          expressions: [
            filter("eventName", "click"),
            filter(
              "linkUrl",
              "^https://apps[.]apple[.]com/([^?#]+/)?id6762331629/?([?#].*)?$",
              "FULL_REGEXP",
            ),
          ],
        },
      },
    ],
  },
};

function publicPath(raw: string) {
  const path = raw.split(/[?#]/)[0];
  if (
    !/^\/(?!\/)[\p{L}\p{N}/_-]{0,160}$/u.test(path) ||
    /(?:^|\/)(?:admin|infra|dashboard|api|studio|preview|ai-infra|auth)(?:\/|$)|\d{7,}|[a-z0-9]{24,}/i.test(
      path,
    )
  )
    return null;
  return path;
}
const channels: Record<string, string> = {
  "Organic Search": "자연 검색",
  "Organic Social": "일반 소셜",
  "AI Assistant": "AI 어시스턴트",
  "Organic Video": "일반 동영상",
  Direct: "직접 방문",
  Referral: "외부 링크",
  "Paid Search": "유료 검색",
  "Paid Social": "유료 소셜",
  Unassigned: "미분류",
};
type Query = ReturnType<typeof google>;
type Result = Awaited<ReturnType<Query>>;
type Row = NonNullable<Result["rows"]>[number];
const dim = (r: Row, i = 0) => r.dimensionValues?.at(i)?.value ?? "";
function value(r: Row, i = 0) {
  const v = r.metricValues?.[i]?.value;
  if (!v || !Number.isFinite(+v) || +v < 0) throw Error("Invalid GA4 metric");
  return +v;
}
const code = (r: Row) => (/^[A-Z]{2}$/.test(dim(r)) ? dim(r) : "ZZ");
const key = (n: number) => "last" + n;
function rows(data: Result, n: number) {
  return (data.rows ?? []).filter((r) => dim(r, -1) === key(n) && value(r) > 0);
}
function users(data: Result, n: number) {
  const total = data.totals?.find((r) => dim(r, -1) === key(n));
  if (!total && rows(data, n).length) throw Error("Missing GA4 total");
  return total ? value(total) : 0;
}

function ranked(data: Result, n: number, minViews = 0) {
  return rows(data, n)
    .flatMap((r) => {
      const path = publicPath(dim(r));
      if (!path) return [];
      if (!minViews) return [{ path, value: value(r) }];
      const views = value(r, 1);
      return views >= minViews
        ? [{ path, value: value(r) / views, views }]
        : [];
    })
    .sort((a, b) => b.value - a.value)
    .slice(0, 10);
}

// GA4 source labels can be arbitrary UTM values. Only expose known labels
// and public-looking domains, never URLs, internal hosts or campaign IDs.
const aiHost =
  /(?:^|\.)(?:chatgpt\.com|chat\.openai\.com|perplexity\.ai|gemini\.google\.com|bard\.google\.com|claude\.ai|copilot\.microsoft\.com|chat\.deepseek\.com|grok\.com)$/;
function sourceKind(raw: string): Referrer["kind"] | undefined {
  if (raw === "(direct)") return "direct";
  if (raw === "(not set)") return "unknown";
  const name = raw.toLowerCase();
  if (/^(chatgpt|perplexity|gemini|claude|copilot|deepseek|grok)$/.test(name))
    return "ai";
  if (
    /^(google|naver|daum|bing|yahoo|baidu|duckduckgo|threads|facebook|instagram|twitter|x|linkedin|producthunt|openai|kakao|youtube|reddit|tiktok|pinterest|medium|github|brunch)$/.test(
      name,
    )
  )
    return "site";
  if (
    name.length > 90 ||
    !/^(?:[a-z0-9](?:[a-z0-9-]{0,30}[a-z0-9])?\.){1,5}[a-z]{2,16}$/.test(
      name,
    ) ||
    /\d{7,}|[a-z0-9]{24,}|\.(?:internal|local|test|invalid|localhost|lan|corp|example)$/.test(
      name,
    )
  )
    return;
  return aiHost.test(name) ? "ai" : "site";
}

type TrafficReader = (
  dimensions: string[],
  metrics?: string[],
  ...filters: object[]
) => Promise<Result>;
async function referralReports(read: TrafficReader) {
  const source = ["sessionSource"];
  const dates = ["sessionSource", "date"];
  // Separate event-filtered reports keep clicks attributed to the originating
  // session. Neither daily users nor users from different sites are additive.
  const [visits, clicks, pages] = await Promise.all([
    read(source, [
      "totalUsers",
      "activeUsers",
      "sessions",
      "engagedSessions",
      "userEngagementDuration",
    ]),
    read(source, undefined, store).catch(() => null),
    read(["sessionSource", "landingPage"], ["sessions"]).catch(() => null),
  ]);
  const [days, storeDays] = await Promise.all([
    read(dates, ["sessions", "totalUsers"]).catch(() => null),
    read(dates, undefined, store).catch(() => null),
  ]);
  return { visits, clicks, pages, days, storeDays };
}

function referralWindow(
  reports: Awaited<ReturnType<typeof referralReports>>,
  n: number,
  start: string,
  end: string,
  storeTotal: number,
): WindowStats["referrals"] {
  const { visits, clicks, pages, days, storeDays } = reports;
  const traffic = rows(visits, n);
  if (!traffic.length) return;
  const counts = new Map(
    clicks && rows(clicks, n).map((r) => [dim(r), value(r)]),
  );
  const measured = clicks && (counts.size || !storeTotal);
  const sites = traffic.flatMap((row): Referrer[] => {
    const source = dim(row),
      kind = sourceKind(source);
    if (!kind) return [];
    const users = value(row);
    const converted = counts.get(source) ?? 0;
    return [
      {
        source,
        kind,
        users,
        active: value(row, 1),
        sessions: value(row, 2),
        engaged: value(row, 3),
        seconds: value(row, 4),
        store: measured && converted <= users ? converted : null,
        landings: pages ? [] : null,
        daily: days?.rows?.length ? {} : null,
        dailyStore:
          storeDays && (storeDays.rows?.length || !storeTotal) ? {} : null,
      },
    ];
  });
  // Bound the public snapshot even when referral spam adds many small sites.
  sites.sort((a, b) => (b.store ?? 0) - (a.store ?? 0) || b.users - a.users);
  const selected = new Map(
    sites.slice(0, 100).map((site) => [site.source, site]),
  );
  const paths = new Map<Referrer, Map<string, number>>();
  for (const row of pages ? rows(pages, n) : []) {
    const site = selected.get(dim(row)),
      path = publicPath(dim(row, 1));
    if (!site || !path) continue;
    const entries = paths.get(site) ?? new Map<string, number>();
    entries.set(path, (entries.get(path) ?? 0) + value(row));
    paths.set(site, entries);
  }
  for (const [site, entries] of paths) {
    site.landings = Array.from(entries, ([path, value]) => ({ path, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);
  }
  for (const report of [days, storeDays]) {
    for (const row of report?.rows ?? []) {
      const site = selected.get(dim(row)),
        d = dim(row, 1);
      if (!site || !/^\d{8}$/.test(d)) continue;
      const day = d.slice(0, 4) + "-" + d.slice(4, 6) + "-" + d.slice(6);
      if (day < start || day > end) continue;
      if (report === days && site.daily)
        site.daily[day] = { sessions: value(row), users: value(row, 1) };
      if (report === storeDays && site.dailyStore)
        site.dailyStore[day] = value(row);
    }
  }
  return {
    sites: [...selected.values()],
    limited: selected.size < traffic.length,
  };
}

export async function collectTraffic(
  token: string,
  property: string,
  end: string,
): Promise<Traffic> {
  const query = google(token, "web", property);
  // All four overlapping ranges in each report retain GA4's own distinct totals.
  const dateRanges = trafficPeriods.map((n) => ({
    startDate: shift(end, 1 - n),
    endDate: end,
    name: key(n),
  }));
  async function read(
    dimensions: string[],
    metrics = ["totalUsers"],
    ...filters: object[]
  ) {
    const dailyBreakdown = dimensions[1] === "date";
    const data = await query({
      dimensions: dimensions.map((name) => ({ name })),
      metrics: metrics.map((name) => ({ name })),
      dimensionFilter: {
        andGroup: { expressions: [filter("platform", "web"), ...filters] },
      },
      dateRanges: dailyBreakdown ? dateRanges.slice(-1) : dateRanges,
      ...(dimensions[0] === "date" && { metricAggregations: ["TOTAL"] }),
      limit: "100000",
    });
    if (
      data.metadata?.timeZone !== "Asia/Seoul" ||
      data.metadata.subjectToThresholding ||
      data.metadata.dataLossFromOtherRow ||
      data.metadata.samplingMetadatas?.length ||
      (data.rowCount ?? 0) > (data.rows?.length ?? 0)
    )
      throw Error("Incomplete traffic report");
    return data;
  }
  const [visits, search, clicks, converted] = await Promise.all([
    read(["date"]),
    read(["date"], undefined, organic),
    read(["date"], undefined, store),
    read(["date"], undefined, organic, store),
  ]);
  if (!visits.rows?.length) throw Error("Missing visitors");
  const [countries, days, hours] = await Promise.all([
    read(["countryId"]),
    read(["countryId", "date"]),
    read(
      ["countryId", "hour"],
      ["eventCount"],
      filter("eventName", "session_start"),
    ),
  ]);
  const [landing, engagement, storePages, organicPages, byChannel] =
    await Promise.all([
      read(["landingPage"], ["sessions"]),
      read(["pagePath"], ["userEngagementDuration", "screenPageViews"]),
      read(["pagePath"], undefined, store),
      read(["pagePath"], undefined, organic, store),
      read(["sessionDefaultChannelGroup"], undefined, store),
    ]);
  const sources = await referralReports(read).catch(() => null);
  const windows = {} as Traffic["windows"];
  for (const n of trafficPeriods) {
    const dates = Array.from({ length: n }, (_, i) => shift(end, 1 - n + i));
    const dayKey = (d: string) => d.replaceAll("-", "");
    const dailyMap = (data: Result) =>
      new Map(rows(data, n).map((r) => [dim(r), value(r)]));
    const all = dailyMap(visits),
      out = dailyMap(clicks),
      viaSearch = dailyMap(converted);
    const daily = dates.map((date) => {
      const k = dayKey(date);
      const visitors = all.get(k) ?? null;
      return {
        date,
        users: visitors,
        store: visitors ? (out.get(k) ?? 0) : null,
        organicStore: visitors ? (viaSearch.get(k) ?? 0) : null,
      };
    });
    const places = new Map<string, Country>();
    for (const r of rows(countries, n)) {
      places.set(code(r), {
        code: code(r),
        users: value(r),
        daily: {},
        hours: Array(24).fill(0),
      });
    }
    for (const r of days.rows ?? []) {
      const place = places.get(code(r)),
        d = dim(r, 1);
      if (place && d >= dayKey(dates[0]) && d <= dayKey(end))
        place.daily[d.slice(0, 4) + "-" + d.slice(4, 6) + "-" + d.slice(6)] =
          value(r);
    }
    for (const r of rows(hours, n)) {
      const place = places.get(code(r)),
        h = dim(r, 1);
      // GA4 can return both "8" and "08" for 8 AM.
      if (!place || !/^(?:[01]?\d|2[0-3])$/.test(h))
        throw Error("Unknown hour or country");
      place.hours[+h] += value(r);
    }
    const storeTotal = users(clicks, n);
    let referrals: WindowStats["referrals"];
    try {
      if (sources)
        referrals = referralWindow(sources, n, dates[0], end, storeTotal);
    } catch {
      // Invalid source rows must not replace the main traffic report.
      console.warn("Incomplete GA4 source metrics");
    }
    windows[n] = {
      users: users(visits, n),
      organic: users(search, n),
      store: storeTotal,
      referrals,
      organicStore: users(converted, n),
      daily,
      countries: [...places.values()].sort((a, b) => b.users - a.users),
      landings: ranked(landing, n),
      engagement: ranked(engagement, n, 1),
      frequent: ranked(engagement, n, 5),
      storePages: ranked(storePages, n),
      organicPages: ranked(organicPages, n),
      channels: rows(byChannel, n)
        .map((r) => ({
          name: Object.hasOwn(channels, dim(r)) ? channels[dim(r)] : "기타",
          users: value(r),
        }))
        .sort((a, b) => b.users - a.users),
    };
  }
  return { end, windows };
}
