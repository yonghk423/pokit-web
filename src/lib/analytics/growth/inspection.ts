export type IndexCheck = {
  path: string;
  status: string;
  coverage: string;
  crawled: string | null;
  robots: string;
  fetch: string;
  canonical: boolean | null;
};
export type MapCheck = {
  path: string;
  pending: boolean;
  errors: number;
  warnings: number;
  last: string | null;
  submitted: number | null;
};
export function pathsFor(day: string, slugs: string[]) {
  const locales = ["ko", "en", "ja", "zh-TW"];
  const i = Math.floor(Date.parse(day) / 86400000) % 4;
  return [
    ...new Set([
      "/ko/app",
      "/" + locales[i] + "/app",
      ...slugs
        .filter((s) => /^daylight-[a-z0-9-]+$/.test(s))
        .slice(0, 2)
        .map((s) => "/ko/articles/" + s),
    ]),
  ];
}

const site = "https://www.pokitstory.com/";
export function allowedPath(path: string) {
  return (
    /^\/(ko|en|ja|zh-TW)(?:\/(?:app(?:\/(?:library|daylight-story))?|articles(?:\/[a-zA-Z0-9가-힣_-]+)?))?\/?$/.test(
      path,
    ) && path.length < 190
  );
}
async function read(token: string, url: string, body?: object) {
  const r = await fetch(url, {
    method: body ? "POST" : "GET",
    body: body ? JSON.stringify(body) : undefined,
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
    },
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
    redirect: "error",
  });
  if (!r.ok) throw Error("Google inspection " + r.status);
  return r.json();
}
export async function inspect(
  token: string,
  path: string,
): Promise<IndexCheck> {
  if (!allowedPath(path)) throw Error("Unsupported path");
  const inspectionUrl = new URL(path, site).href;
  const result = await read(
    token,
    "https://searchconsole.googleapis.com/v1/urlInspection/index:inspect",
    { inspectionUrl, siteUrl: site, languageCode: "ko-KR" },
  );
  const r = result.inspectionResult?.indexStatusResult;
  if (!r?.verdict) throw Error("Missing inspection");
  return {
    path,
    status: r.verdict,
    coverage: r.coverageState ?? "상태 미확인",
    crawled: r.lastCrawlTime?.slice(0, 10) ?? null,
    robots: r.robotsTxtState ?? "—",
    fetch: r.pageFetchState ?? "—",
    canonical: r.googleCanonical ? r.googleCanonical === inspectionUrl : null,
  };
}
export async function maps(token: string): Promise<MapCheck[]> {
  const data = await read(
    token,
    "https://www.googleapis.com/webmasters/v3/sites/" +
      encodeURIComponent(site) +
      "/sitemaps",
  );
  type MapRow = {
    path: string;
    errors?: string;
    warnings?: string;
    isPending?: boolean;
    lastDownloaded?: string;
    contents?: { submitted: string }[];
  };
  return ((data.sitemap ?? []) as MapRow[])
    .filter((r) => r.path.startsWith(site))
    .map((r) => ({
      path: new URL(r.path).pathname,
      pending: !!r.isPending,
      errors: Number(r.errors ?? 0),
      warnings: Number(r.warnings ?? 0),
      last: r.lastDownloaded?.slice(0, 10) ?? null,
      submitted:
        r.contents?.reduce((n, v) => n + Number(v.submitted), 0) ?? null,
    }));
}
