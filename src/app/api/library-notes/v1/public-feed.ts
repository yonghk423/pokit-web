import { NextResponse } from "next/server";

const headers = { "Cache-Control": "private, no-store" };
const endpoint = "https://www.pokitstory.com/api/library-notes/v1/posts";

export function isMonitorRequest(req: Request) {
  return process.env.NODE_ENV === "development" && !process.env.VERCEL && !process.env.CI &&
    req.headers.get("host") === "localhost:3000" &&
    new URL(req.url).origin === "http://localhost:3000";
}

// Build a new anonymous request. Never proxy headers, cookies, request bodies,
// arbitrary query parameters, redirects or a caller-supplied destination.
export async function publicFeed(req: Request) {
  const fail = (status: number, error = "unavailable") =>
    NextResponse.json({ error }, { status, headers });
  if (!isMonitorRequest(req) || req.method !== "GET") return fail(403);
  const params = new URL(req.url).searchParams;
  const url = new URL(endpoint);
  const before = params.get("before");
  const id = params.get("id");
  if (before !== null || id !== null) {
    if (!before || !id || !/^\d{1,19}$/.test(id) || before.length > 40 ||
        !/^\d{4}-\d{2}-\d{2}T/.test(before) || !Number.isFinite(Date.parse(before))) return fail(400);
    url.searchParams.set("before", before);
    url.searchParams.set("id", id);
  } else {
    // Production shares only requests with an empty query for 30 seconds.
    url.searchParams.set("live", "1");
  }
  try {
    const response = await fetch(url, {
      method: "GET", credentials: "omit", redirect: "error", cache: "no-store",
      signal: AbortSignal.any([req.signal, AbortSignal.timeout(6500)]),
    });
    const data = await response.json();
    if (data?.error === "maintenance" || data?.mode === "off") return fail(503, "maintenance");
    if (!response.ok || !Array.isArray(data?.posts) || typeof data.hasMore !== "boolean")
      return fail(response.status === 429 ? 429 : 503);
    const posts = data.posts
      .filter((row: Record<string, unknown>) => !row.moderated)
      .map(({ id, nickname, entry, reason, createdAt, likes }:
        Record<string, unknown>) => ({ id, nickname, entry, reason, createdAt, likes }));
    return NextResponse.json({ posts, hasMore: data.hasMore, mode: data.mode }, { headers });
  } catch {
    return fail(503);
  }
}
