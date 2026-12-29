import { unstable_cache } from "next/cache";
import { accessToken, searchHistory } from "../google";
import { dateIn, shift } from "../model";
import { published, mergeReports } from "./reports";
import { records, documentFor, mutate } from "../sanity";
import { combine } from "./morning";
import type { Growth, History, Work, Reading } from "./model";

export async function loadGrowth(save = false): Promise<Growth> {
  const search = unstable_cache(
    async () => searchHistory(await accessToken()),
    ["growth-search-v2", dateIn("Asia/Seoul")],
    { revalidate: 3600 },
  );
  const [rows, [blog, gsc]] = await Promise.all([
    records(
      'slot in ["archive","milestones"] || string::startsWith(slot,"geo:") || string::startsWith(slot,"seo:") || string::startsWith(slot,"extra:") || string::startsWith(slot,"status-") || (string::startsWith(slot,"strategy:") && slot >= $from) || string::startsWith(slot,"receipt-") || string::startsWith(slot,"audit-")',
      { from: "strategy:" + shift(dateIn("Asia/Seoul"), -30) },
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
    .map((r) => r.payload as Reading)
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
    plans: rows
      .filter((r) => r.id.startsWith("strategy:"))
      .map((r) => r.payload),
    audits: Object.fromEntries(
      rows
        .filter((r) => r.id.startsWith("audit-"))
        .map((r) => [r.id, r.payload]),
    ),
    receipts: Object.fromEntries(
      rows
        .filter((r) => r.id.startsWith("receipt-"))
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
