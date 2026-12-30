import { accessToken, google } from "../google";
import { dateIn, shift, trafficPeriods, type TrafficPeriod } from "../model";
import { store } from "../traffic";
import { documentFor, mutate, records } from "../sanity";
import type { AiTraffic, AiSessions } from "./model";

type Query = ReturnType<typeof google>;
const days = 190;
function count(n: unknown) {
  if (typeof n === "string" && /^\d+$/.test(n)) n = Number(n);
  if (typeof n !== "number" || !Number.isSafeInteger(n) || n < 0)
    throw Error("Invalid total");
  return n;
}

async function chatVisits(query: Query, endDate: string) {
  const web = {
    filter: {
      fieldName: "platform",
      stringFilter: { matchType: "EXACT", value: "web" },
    },
  };
  const chat = {
    filter: {
      fieldName: "sessionSource",
      stringFilter: {
        matchType: "FULL_REGEXP",
        value: "(.*[.])?(chatgpt[.]com|chat[.]openai[.]com)",
      },
    },
  };
  async function sessions(byDay: boolean, ...filters: object[]) {
    const d = await query({
      dateRanges: byDay
        ? [{ startDate: shift(endDate, 1 - days), endDate }]
        : trafficPeriods.map((n) => ({
            startDate: shift(endDate, 1 - n),
            endDate,
            name: "last" + n,
          })),
      dimensions: byDay ? [{ name: "date" }] : [],
      metrics: [{ name: "sessions" }],
      dimensionFilter: { andGroup: { expressions: [web, ...filters] } },
    });
    const m = d.metadata;
    if (
      m?.timeZone !== "Asia/Seoul" ||
      m.subjectToThresholding ||
      m.dataLossFromOtherRow ||
      m.samplingMetadatas?.length ||
      (d.rowCount ?? 0) > (d.rows?.length ?? 0)
    )
      throw Error("Incomplete GA4 attribution");
    const values = new Map<string, number>();
    for (const row of d.rows ?? []) {
      const key = row.dimensionValues?.[0]?.value ?? "";
      if (!byDay) {
        if (!trafficPeriods.some((n) => key === "last" + n) || values.has(key))
          throw Error("Invalid period");
        values.set(key, count(row.metricValues?.[0]?.value));
        continue;
      }
      if (!/^\d{8}$/.test(key)) throw Error("Unexpected GA4 date");
      const day = key.slice(0, 4) + "-" + key.slice(4, 6) + "-" + key.slice(6);
      if (values.has(day)) throw Error("Duplicate day");
      values.set(day, count(row.metricValues?.[0]?.value));
    }
    return values;
  }
  const [all, visits, stores] = await Promise.all([
    sessions(true),
    sessions(true, chat),
    sessions(true, chat, store).catch(() => null),
  ]);
  if (!all.size) throw Error("No web traffic data");
  // A missing source is zero only when GA4 actually reported traffic for that day.
  const rows: AiTraffic["chat"] = {};
  for (const [date, total] of all) {
    if (!total) continue;
    rows[date] = {
      sessions: visits.get(date) ?? 0,
      store: stores ? (stores.get(date) ?? 0) : null,
    };
  }
  // Sessions can cross midnight. Take each window total directly from GA4.
  const windows = {} as Record<TrafficPeriod, AiSessions>;
  const last = Object.keys(rows).sort().at(-1);
  if (!last) throw Error("No complete GA4 day");
  endDate = last;
  const [totals, conversions] = await Promise.all([
    sessions(false, chat),
    sessions(false, chat, store).catch(() => null),
  ]);
  for (const n of trafficPeriods) {
    const key = "last" + n;
    windows[n] = {
      sessions: totals.get(key) ?? 0,
      store: conversions ? (conversions.get(key) ?? 0) : null,
    };
  }
  return { rows, totals: { end: endDate, windows } };
}

async function aiSearch(query: Query, endDate: string) {
  const r = await query({
    type: "web",
    scope: "generativeAi",
    dataState: "final",
    dimensions: ["date"],
    startDate: shift(endDate, 1 - days),
    endDate,
    rowLimit: days,
  });
  const rows: AiTraffic["google"] = {};
  for (const row of r.rows ?? []) {
    const date = row.keys?.[0];
    if (!date || !/^\d{4}-\d\d-\d\d$/.test(date) || rows[date])
      throw Error("Unexpected GSC date");
    rows[date] = {
      impressions: count(row.impressions),
      clicks: count(row.clicks),
    };
  }
  if (!Object.keys(rows).length) throw Error("No Google AI rows");
  return rows;
}

export async function collectAiTraffic(
  web: Query,
  search: Query,
  date: string,
  prior?: AiTraffic,
) {
  const end = shift(date, -1);
  const [chat, google] = await Promise.allSettled([
    chatVisits(web, end),
    aiSearch(search, end),
  ]);
  if (chat.status === "rejected" && google.status === "rejected")
    throw Error("AI traffic unavailable");
  const recent = <T>(rows: Record<string, T>) =>
    Object.fromEntries(
      Object.entries(rows).filter(
        ([day]) => day >= shift(date, -days) && day <= end,
      ),
    );
  const chatRows = { ...prior?.chat };
  if (chat.status === "fulfilled")
    for (const [day, row] of Object.entries(chat.value.rows)) {
      chatRows[day] = {
        ...row,
        store: row.store ?? chatRows[day]?.store ?? null,
      };
    }
  return {
    chat: recent(chatRows),
    chatTotals:
      chat.status === "fulfilled" ? chat.value.totals : prior?.chatTotals,
    google: recent({
      ...prior?.google,
      ...(google.status === "fulfilled" ? google.value : {}),
    }),
    chatChecked:
      chat.status === "fulfilled" && chat.value.totals.end === end
        ? date
        : prior?.chatChecked,
    googleChecked: google.status === "fulfilled" ? date : prior?.googleChecked,
    storeChecked:
      chat.status === "fulfilled" &&
      chat.value.totals.windows[1].store !== null &&
      Object.values(chat.value.rows).some((r) => r.store !== null)
        ? date
        : prior?.storeChecked,
  } satisfies AiTraffic;
}

export async function refreshAiTraffic() {
  const date = dateIn("Asia/Seoul");
  const [token, config] = await Promise.all([
    accessToken(),
    records('slot in ["aiTraffic","settings"]'),
  ]);
  const property = config.find((r) => r.id === "settings")?.payload?.web;
  if (typeof property !== "string" || !/^[1-9]\d{3,13}$/.test(property))
    throw Error("Missing Story property");
  const saved = config.find((r) => r.id === "aiTraffic");
  const payload = await collectAiTraffic(
    google(token, "web", property),
    google(token, "search", ""),
    date,
    saved?.payload,
  );
  await mutate([
    { createOrReplace: documentFor({ id: "aiTraffic", payload }) },
  ]);
  return [
    payload.chatChecked,
    payload.googleChecked,
    payload.storeChecked,
  ].every((day) => day === date);
}
