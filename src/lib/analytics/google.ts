import { readFile } from "node:fs/promises";
import { maxExploreDays, type Exploration, type Pair, type Plan } from "./explore";
import { SignJWT, importPKCS8 } from "jose";
import {
  dateIn,
  shift,
  type Id,
  type Snapshot,
  type Rank,
  type Source,
  type Series,
} from "./model";

const site = "https://www.pokitstory.com/";
const tokenURL = "https://oauth2.googleapis.com/token";
const scope =
  "https://www.googleapis.com/auth/analytics.readonly https://www.googleapis.com/auth/webmasters.readonly";
class SourceError extends Error {}
function localKeyFile() {
  if (process.env.NODE_ENV === "development" && !process.env.VERCEL)
    return process.env.GSC_SERVICE_ACCOUNT_KEY_FILE;
}
export function hasGoogleCredentials() {
  return Boolean(process.env.ANALYTICS_GOOGLE_JSON || localKeyFile());
}
export async function accessToken(
  credentials = process.env.ANALYTICS_GOOGLE_JSON,
) {
  const file = localKeyFile();
  if (!credentials && file) credentials = await readFile(file, "utf8");
  if (!credentials)
    throw new SourceError("Google 서비스 계정 연결이 필요해요.");
  const { client_email, private_key } = JSON.parse(credentials);
  const assertion = await new SignJWT({ scope })
    .setProtectedHeader({ alg: "RS256" })
    .setIssuer(client_email)
    .setAudience(tokenURL)
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(await importPKCS8(private_key, "RS256"));
  const response = await fetch(tokenURL, {
    method: "POST",
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  if (!response.ok) throw new SourceError("Google 계정 인증을 확인해 주세요.");
  const { access_token } = await response.json();
  if (!access_token) throw new SourceError("Google 인증 실패");
  return access_token as string;
}
type Row = {
  keys?: string[];
  clicks?: number;
  impressions?: number;
  position?: number;
  dimensionValues?: { value: string }[];
  metricValues?: { value: string }[];
};
type Result = {
  rows?: Row[];
  totals?: Row[];
  rowCount?: number;
  metadata?: {
    timeZone?: string;
    subjectToThresholding?: boolean;
    samplingMetadatas?: unknown[];
    dataLossFromOtherRow?: boolean;
  };
};
export function google(token: string, source: Source, property: string) {
  return async (body: object): Promise<Result> => {
    const search = source === "search";
    const url = search
      ? "https://www.googleapis.com/webmasters/v3/sites/" +
        encodeURIComponent(site) +
        "/searchAnalytics/query"
      : "https://analyticsdata.googleapis.com/v1beta/properties/" +
        property +
        ":runReport";
    const r = await fetch(url, {
      method: "POST",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    if (!r.ok) {
      const error = (await r.json().catch(() => null))?.error;
      if (
        error?.details?.some(
          (d: { reason: string }) => d.reason === "SERVICE_DISABLED",
        )
      )
        throw new SourceError(
          (search ? "Search Console" : "Analytics Data") +
            " API를 활성화해 주세요.",
        );
      throw new SourceError(
        r.status === 403
          ? "서비스 계정의 읽기 권한을 확인해 주세요."
          : r.status === 429
            ? "조회 한도를 초과했어요. 잠시 후 다시 시도해 주세요."
            : "Google 조회 오류 (" + r.status + ")",
      );
    }
    return r.json();
  };
}
type Query = ReturnType<typeof google>;
function checked(n: unknown) {
  const num = Number(n);
  return n == null || !Number.isFinite(num) || num < 0 ? null : num;
}
function daily(end: string, values: Map<string, number | null>): Series {
  return {
    points: Array.from({ length: 360 }, (_, i) => {
      const date = shift(end, i - 359);
      return { date, value: values.get(date) ?? null };
    }),
  };
}
function safeLabel(input: string) {
  const label = input.split(/[?#]/)[0].trim().slice(0, 100);
  return !label || /@|\d{7,}|[\u0000-\u001f]/.test(label) ? "(비공개)" : label;
}
function rank(title: string, unit: string, rows: Row[] = []): Rank {
  return {
    title,
    unit,
    rows: rows
      .flatMap((row) => {
        const label = safeLabel(
          row.keys?.[0] ?? row.dimensionValues?.[0]?.value ?? "",
        );
        const value = checked(row.clicks ?? row.metricValues?.[0]?.value);
        return value === null ? [] : [{ label, value }];
      })
      .slice(0, 10),
  };
}
function addRow(map: Map<string, Row>, date: string, row: Row) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || map.has(date))
    throw new SourceError("날짜가 중복되거나 올바르지 않아요.");
  map.set(date, row);
}
const japan = {
  dimensionFilterGroups: [
    {
      filters: [
        { dimension: "country", operator: "equals", expression: "jpn" },
      ],
    },
  ],
};
function gscBody(endDate: string, dimension: string, days = 7) {
  return {
    startDate: shift(endDate, 1 - days),
    endDate,
    dimensions: [dimension],
    type: "web",
    dataState: "final",
    rowLimit: dimension === "date" ? 400 : 10,
  };
}
async function searchData(query: Query, snapshot: Snapshot) {
  const zone = "America/Los_Angeles";
  const request = gscBody(shift(dateIn(zone), -1), "date", 370);
  const all = await query(request);
  const dates = new Map<string, Row>();
  for (const row of all.rows ?? []) addRow(dates, row.keys?.[0] ?? "", row);
  const end = [...dates.keys()].sort().at(-1);
  if (!end) throw new SourceError("확정된 검색 실적이 없어요.");
  const data = snapshot.data;
  for (const id of ["clicks", "impressions", "ctr", "position"] as const) {
    data[id] = daily(
      end,
      new Map(
        [...dates].map(([date, r]) => [
          date,
          id === "ctr"
            ? r.impressions && r.clicks != null
              ? (100 * r.clicks) / r.impressions
              : null
            : checked(r[id]),
        ]),
      ),
    );
  }
  const [jp, keywords, pages] = await Promise.all(
    [
      query({ ...request, ...japan }),
      query(gscBody(end, "query")),
      query(gscBody(end, "page")),
    ].map((p) => p.catch(() => null)),
  );
  if (jp) {
    const days = new Map<string, Row>();
    for (const r of jp.rows ?? []) addRow(days, r.keys?.[0] ?? "", r);
    data.japan = daily(
      end,
      new Map(
        [...dates.keys()].map((date) => [
          date,
          checked(days.get(date)?.clicks),
        ]),
      ),
    );
  }
  if (keywords) snapshot.ranks.push(rank("유입 검색어", "클릭", keywords.rows));
  if (pages) snapshot.ranks.push(rank("검색 유입 페이지", "클릭", pages.rows));
  if (!jp || !keywords || !pages)
    snapshot.warning = "일부 상세 조회에 실패했어요.";
  Object.assign(snapshot, { zone, end });
}
const gaDate = (date: string) =>
  date.replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3");
function gaBody(
  app: boolean,
  dimension: string,
  names: string[],
  startDate: string,
  endDate: string,
) {
  return {
    dimensions: [{ name: dimension }],
    metrics: names.map((name) => ({ name })),
    dateRanges: [{ startDate, endDate }],
    dimensionFilter: {
      filter: {
        fieldName: "platform",
        stringFilter: {
          matchType: "EXACT",
          caseSensitive: false,
          value: app ? "iOS" : "web",
        },
      },
    },
    ...(dimension === "date"
      ? {}
      : {
          orderBys: [{ desc: true, metric: { metricName: names[0] } }],
          limit: "10",
        }),
  };
}
async function gaData(query: Query, snapshot: Snapshot) {
  const app = snapshot.source === "app";
  const names = ["activeUsers", "newUsers", "screenPageViews", "sessions"];
  const report = await query(
    gaBody(app, "date", names, "370daysAgo", "yesterday"),
  );
  const dates = new Map<string, Row>();
  for (const row of report.rows ?? [])
    addRow(dates, gaDate(row.dimensionValues?.[0]?.value ?? ""), row);
  const end = [...dates.keys()].sort().at(-1);
  if (!end)
    throw new SourceError(
      (app ? "iOS" : "웹") + " 스트림에서 조회된 자료가 없어요.",
    );
  const zone = report.metadata?.timeZone;
  if (!zone) throw new SourceError("속성의 시간대를 확인할 수 없어요.");
  const ids: Id[] = app
    ? ["appActive", "appNew", "appViews", "appSessions"]
    : ["webActive", "webNew", "webViews", "webSessions"];
  ids.forEach((id, index) => {
    snapshot.data[id] = daily(
      end,
      new Map(
        [...dates].map(([date, r]) => [
          date,
          checked(r.metricValues?.[index]?.value),
        ]),
      ),
    );
  });
  const { dimensionFilter } = gaBody(
    app,
    "date",
    names,
    "yesterday",
    "yesterday",
  );
  // GA4 accepts at most four date ranges per report. Keep the two older
  // presets for alerts and compare each range against its own prior period.
  for (const id of ids) snapshot.data[id]!.totals = {};
  let limited = false;
  for (const spans of [[7, 28], [30, 90], [180]] as const) {
    const result = await query({
      dateRanges: spans.flatMap((n) =>
        [0, n].map((offset) => ({
          startDate: shift(end, 1 - n - offset),
          endDate: shift(end, -offset),
        })),
      ),
      metrics: names.map((name) => ({ name })),
      dimensionFilter,
    }).catch(() => null);
    if (
      !result ||
      result.metadata?.subjectToThresholding ||
      result.metadata?.dataLossFromOtherRow
    ) {
      limited = true;
      continue;
    }
    ids.forEach((id, i) => {
      const get = (index: number) =>
        checked(
          result.rows?.find(
            (row) => row.dimensionValues?.[0]?.value === "date_range_" + index,
          )?.metricValues?.[i]?.value,
        );
      spans.forEach((n, j) => {
        snapshot.data[id]!.totals![n] = [get(j * 2), get(j * 2 + 1)];
      });
    });
  }
  const views = await query(
    gaBody(
      app,
      app ? "unifiedScreenClass" : "pagePath",
      ["screenPageViews"],
      shift(end, -6),
      end,
    ),
  ).catch(() => null);
  if (views)
    snapshot.ranks.push(
      rank(app ? "인기 화면" : "인기 페이지", "조회", views.rows),
    );
  if (
    !views ||
    limited ||
    report.metadata?.subjectToThresholding ||
    report.metadata?.dataLossFromOtherRow
  )
    snapshot.warning =
      "일부 상세 자료가 없거나 Google의 집계 제한이 적용됐어요.";
  Object.assign(snapshot, { zone, end });
}
export async function collect(
  source: Source,
  id: string,
  token: Promise<string>,
  last?: Snapshot,
): Promise<Snapshot> {
  const property = source === "search" ? site : id;
  const checked = new Date().toISOString();
  const snapshot: Snapshot = { source, property, checked, data: {}, ranks: [] };
  try {
    if (!property) throw new SourceError("GA4 속성 ID를 입력해 주세요.");
    const query = google(await token, source, property);
    await (source === "search"
      ? searchData(query, snapshot)
      : gaData(query, snapshot));
    return { ...snapshot, success: checked };
  } catch (error) {
    return {
      ...(last?.property === property
        ? last
        : { source, property, data: {}, ranks: [] }),
      checked,
      error:
        error instanceof SourceError
          ? error.message
          : "연결을 확인하고 다시 수집해 주세요.",
    };
  }
}
export async function exploreGoogle(
  plan: Plan,
  snapshot: Snapshot,
  until?: string,
): Promise<Exploration> {
  const { source, days } = plan;
  if (!snapshot.end || !snapshot.zone || snapshot.source !== source)
    throw new Error("No snapshot");
  const end = until || snapshot.end;
  if (end > snapshot.end || end < shift(snapshot.end, 1 - maxExploreDays))
    throw new Error("Date out of range");
  const start = shift(end, 1 - days);
  const query = google(await accessToken(), source, snapshot.property);
  const search = source === "search",
    app = source === "app";
  const page = app ? "unifiedScreenClass" : "pagePath";
  let warning = false;
  async function read(
    dims: string[],
    metric: string,
    limit: number,
    since = start,
  ) {
    const result = await query(
      search
        ? {
            ...gscBody(end, dims[0]),
            dimensions: dims,
            startDate: since,
            rowLimit: limit,
          }
        : {
            ...gaBody(app, dims[0], [metric], since, end),
            dimensions: dims.map((name) => ({ name })),
            limit: String(limit),
          },
    );
    if (
      result.metadata?.subjectToThresholding ||
      result.metadata?.dataLossFromOtherRow
    )
      warning = true;
    return result.rows || [];
  }
  async function pairs(
    dims: string[],
    metric: string,
    limit = 15,
  ): Promise<Pair[]> {
    try {
      const rows = await read(dims, metric, limit);
      return rows.flatMap((r) => {
        const labels = (
          r.keys ??
          r.dimensionValues?.map((d) => d.value) ??
          []
        ).map(safeLabel);
        const value = checked(
          search
            ? metric === "impressions"
              ? r.impressions
              : r.clicks
            : r.metricValues?.[0]?.value,
        );
        if (
          !value ||
          !labels[0] ||
          labels.length !== dims.length ||
          labels.includes("(비공개)")
        )
          return [];
        return [{ from: labels[0], to: labels[1] || "", value }];
      });
    } catch {
      warning = true;
      return [];
    }
  }
  const [series, pages, flows, countries, terms] = await Promise.all([
    read(["date"], "activeUsers", days * 2, shift(start, -days)),
    pairs([search ? "page" : page], "screenPageViews"),
    search
      ? pairs(["query", "page"], "clicks", 20)
      : pairs(
          [
            "sessionDefaultChannelGroup",
            app ? "unifiedScreenClass" : "landingPage",
          ],
          app ? "screenPageViews" : "sessions",
          20,
        ),
    pairs([search ? "country" : "countryId"], "activeUsers", 200),
    search ? pairs(["query", "page"], "impressions", 60) : [],
  ]);
  for (const list of [terms, pages, countries, flows])
    list.sort((a, b) => b.value - a.value);
  const map = new Map(
    series.map((r) => [
      gaDate(r.keys?.[0] ?? r.dimensionValues?.[0]?.value ?? ""),
      checked(search ? r.clicks : r.metricValues?.[0]?.value),
    ]),
  );
  const points = Array.from({ length: days * 2 }, (_, i) => {
    const date = shift(start, i - days);
    return { date, value: map.get(date) ?? null };
  });
  return {
    ...plan,
    start,
    end,
    zone: snapshot.zone,
    points,
    pages,
    flows,
    countries,
    terms,
    warning,
  };
}

// Keep page-level results separate from the property total. A page can appear
// alongside another page in the same impression.
export async function searchHistory(token: string) {
  const query = google(token, "search", site);
  const end = shift(dateIn("America/Los_Angeles"), -1);
  const read = async (kind: "site" | "app" | "guides") => {
    const filter = kind === "app" ? "app(/|$|[?])" : "articles/daylight-";
    const body = {
      ...gscBody(end, "date", 450),
      dimensions: kind === "guides" ? ["date", "page"] : ["date"],
      rowLimit: 25000,
      ...(kind === "site"
        ? {}
        : {
            dimensionFilterGroups: [
              {
                filters: [
                  {
                    dimension: "page",
                    operator: "includingRegex",
                    expression:
                      "^https://www[.]pokitstory[.]com/(ko|en|ja|zh-TW)/" +
                      filter,
                  },
                ],
              },
            ],
          }),
    };
    const result = await query(body);
    if (result.rows?.length === 25000)
      throw new Error("Search response truncated");
    return result.rows ?? [];
  };
  const [total, app, articles] = await Promise.all([
    read("site"),
    read("app"),
    read("guides"),
  ]);
  const history: import("./growth/model").History = {
    site: {},
    app: {},
    guides: {},
  };
  for (const [kind, rows] of [
    ["site", total],
    ["app", app],
    ["guides", articles],
  ] as const) {
    for (const row of rows) {
      const [date, page] = row.keys ?? [];
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        row.clicks == null ||
        row.impressions == null
      )
        continue;
      const slug = page?.match(
        /\/articles\/(daylight-[a-z0-9-]+)\/?(?:[?#]|$)/,
      )?.[1];
      if (kind === "guides" && !slug) continue;
      const daily =
        kind === "guides" ? (history.guides[slug!] ??= {}) : history[kind];
      const prev = daily[date];
      const impressions = (prev?.impressions ?? 0) + row.impressions;
      const weight =
        (prev?.position ?? 0) * (prev?.impressions ?? 0) +
        (row.position ?? 0) * row.impressions;
      daily[date] = {
        clicks: (prev?.clicks ?? 0) + row.clicks,
        impressions,
        position:
          impressions && row.position != null ? weight / impressions : null,
      };
    }
  }
  if (!Object.keys(history.site).length) throw Error("Missing search series");
  return history;
}

// Search Console clicks and GA4 sessions have different scopes. The two GA4
// counts share the same session acquisition filter and reporting dates.
export async function organicTraffic(
  token: string,
  property: string,
  end: string,
) {
  const start = shift(end, -27);
  const web = google(token, "web", property);
  const sessions = async (event?: string) => {
    const filter = (fieldName: string, value: string, matchType = "EXACT") => ({
      filter: { fieldName, stringFilter: { matchType, value } },
    });
    const expressions = [
      filter("platform", "web"),
      filter("sessionSourceMedium", "google / organic"),
    ];
    if (event) expressions.push(filter("eventName", event));
    if (event === "click")
      expressions.push(
        filter(
          "linkUrl",
          "^https://apps[.]apple[.]com/[^?#]+/id6762331629([?#].*)?$",
          "FULL_REGEXP",
        ),
      );
    const result = await web({
      metrics: [{ name: "sessions" }],
      dateRanges: [{ startDate: start, endDate: end }],
      dimensionFilter: { andGroup: { expressions } },
    });
    if (
      result.metadata?.subjectToThresholding ||
      result.metadata?.dataLossFromOtherRow
    )
      return null;
    return checked(result.rows?.[0]?.metricValues?.[0]?.value);
  };
  const [visits, store, outbound] = await Promise.all([
    sessions().catch(() => null),
    sessions("daylight_store_click").catch(() => null),
    sessions("click").catch(() => null),
  ]);
  return { visits, store: outbound ?? store };
}
