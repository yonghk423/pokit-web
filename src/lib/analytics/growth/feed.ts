import { unstable_cache } from "next/cache";
import { accessToken, searchHistory } from "../google";
import { dateIn } from "../model";
import { published, mergeReports } from "./reports";
import archive from "./archive.json";
import type { Growth, History, Work } from "./model";

export async function loadGrowth(): Promise<Growth> {
  const search = unstable_cache(
    async () => searchHistory(await accessToken()),
    ["growth-search-v1", dateIn("Asia/Seoul")],
    { revalidate: 3600 },
  );
  const [blog, gsc] = await Promise.allSettled([published(), search()]);
  const base = archive.work as Work[];
  const live = gsc.status === "fulfilled" ? gsc.value : undefined;
  const guides: History["guides"] = { ...archive.guides };
  for (const [slug, days] of Object.entries(live?.guides ?? {}))
    guides[slug] = { ...guides[slug], ...days };
  const work =
    blog.status === "fulfilled"
      ? mergeReports(
          base.filter((w) => !w.published),
          blog.value,
        )
      : base;
  return {
    work,
    seo: archive.seo,
    site: { ...archive.site, ...live?.site },
    app: { ...archive.app, ...live?.app },
    guides,
    blogLive: blog.status === "fulfilled",
    searchLive: !!live,
  };
}
