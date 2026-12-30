import { google } from "./google";
import { shift, trafficPeriods, type TrafficPeriod } from "./model";

export type Country = {
  code: string;
  users: number;
  daily: Record<string, number>;
  hours: number[];
};
export type PageStat = { path: string; value: number; views?: number };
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
    const dailyCountries = dimensions[1] === "date";
    const data = await query({
      dimensions: dimensions.map((name) => ({ name })),
      metrics: metrics.map((name) => ({ name })),
      dimensionFilter: {
        andGroup: { expressions: [filter("platform", "web"), ...filters] },
      },
      dateRanges: dailyCountries ? dateRanges.slice(-1) : dateRanges,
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
    windows[n] = {
      users: users(visits, n),
      organic: users(search, n),
      store: users(clicks, n),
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
