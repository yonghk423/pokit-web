import { inspect, maps, pathsFor } from "./inspection";
import { unstable_cache } from "next/cache";
import { accessToken, searchHistory, organicTraffic } from "../google";
import { dateIn } from "../model";
import { published, mergeReports } from "./reports";
import { records, documentFor, mutate } from "../sanity";
import { combine } from "./morning";
import type { Growth, History, Work, Reading, SearchHealth } from "./model";

export async function loadGrowth(save = false): Promise<Growth> {
  const search = unstable_cache(
    async () => searchHistory(await accessToken()),
    ["growth-search-v2", dateIn("Asia/Seoul")],
    { revalidate: 3600 },
  );
  const [rows, [blog, gsc]] = await Promise.all([
    records(
      'slot in ["archive","milestones","searchHealth"] || string::startsWith(slot,"geo:") || string::startsWith(slot,"seo:") || string::startsWith(slot,"extra:") || string::startsWith(slot,"status-") || string::startsWith(slot,"audit-")',
    ),
    Promise.allSettled([published(), search()]),
  ]);
  const history = rows.find((r) => r.id === "archive")?.payload as History;
  if (!history) throw Error("Search archive unavailable");
  const base = rows
    .filter((r) => r.id.startsWith("geo:"))
    .map((r) => r.payload as Work);
  const seo = rows
    .filter((r) => r.id.startsWith("seo:"))
    .map(({ payload }) => {
      const { date, end, total, app } = payload as Reading;
      return { date, end, total, app };
    })
    .reverse();
  const live = gsc.status === "fulfilled" ? gsc.value : undefined;
  const guides: History["guides"] = { ...history.guides };
  for (const [slug, days] of Object.entries(live?.guides ?? {}))
    guides[slug] = { ...guides[slug], ...days };
  const merged = {
    site: { ...history.site, ...live?.site },
    app: { ...history.app, ...live?.app },
    guides,
  };
  const work =
    blog.status === "fulfilled"
      ? mergeReports(
          base.filter((w) => !w.published),
          blog.value,
        )
      : base;
  if (save && live)
    await mutate([
      { createOrReplace: documentFor({ id: "archive", payload: merged }) },
    ]);
  const logs = rows.filter(
    (r) => r.id.startsWith("extra:") || r.id.startsWith("status-"),
  );
  return {
    ...merged,
    health: rows.find((r) => r.id === "searchHealth")?.payload,
    audits: Object.fromEntries(
      rows
        .filter((r) => r.id.startsWith("audit-"))
        .map((r) => [r.id, r.payload]),
    ),
    work: combine(
      work,
      seo,
      logs,
      rows.find((r) => r.id === "milestones")?.payload,
    ),
    seo,
    blogLive: blog.status === "fulfilled",
    searchLive: !!live,
  };
}

// Separate from the public GET. Only the scheduled collector writes this snapshot.
export async function refreshHealth(growth: Growth, property: string) {
  const date = dateIn("Asia/Seoul"),
    end = Object.keys(growth.site).sort().at(-1);
  if (!end) return;
  const slugs = [
    ...new Set(
      growth.work
        .slice()
        .reverse()
        .flatMap((w) => w.guides),
    ),
  ];
  const token = await accessToken();
  const [checks, sitemaps, traffic] = await Promise.all([
    Promise.all(
      pathsFor(date, slugs).map((path) =>
        inspect(token, path).catch(() => null),
      ),
    ),
    maps(token).catch(() => null),
    property ? organicTraffic(token, property, end).catch(() => null) : null,
  ]);
  const payload: SearchHealth = {
    date,
    end,
    checks: checks.filter((c) => c !== null),
    sitemaps,
    visits: traffic?.visits ?? null,
    store: traffic?.store ?? null,
  };
  if (!payload.checks.length && !sitemaps && payload.visits === null)
    throw Error("No inspection data");
  await mutate([
    { createOrReplace: documentFor({ id: "searchHealth", payload }) },
  ]);
}
