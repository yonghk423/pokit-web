import { NextRequest, NextResponse } from "next/server";
import { target, headers } from "./rpc";
import { notifyReaders } from "./live-server";
import { catalogue } from "./catalogue";
import { clean, validText } from "@/app/app/village/validation";
const fail = (status: number, error = "unavailable") =>
  NextResponse.json({ error }, { status, headers });
const codes: Record<string, number> = {
  missing: 404,
  limited: 429,
  restricted: 403,
  readOnly: 403,
  maintenance: 503,
  forbidden: 403,
  conflict: 409,
  duplicate: 409,
  nicknameTaken: 409,
};
export async function feed(req: NextRequest, operator?: { token: string; csrf: string; doc: string }) {
  const server = target(req, !!operator);
  if (!server) return fail(403);
  const read = req.method === "GET";
  const token = read ? null : operator?.token ?? req.cookies.get("village")?.value,
    csrf = read ? null : operator?.csrf ?? req.headers.get("x-village-csrf"),
    doc = read ? null : operator?.doc ?? req.headers.get("x-village-view");
  if (!read && (!token || !csrf || !doc)) return fail(401);
  if (Number(req.headers.get("content-length")) > 16000) return fail(413);
  const params = req.nextUrl.searchParams;
  const input = read
    ? {
        action: "public",
        data: {
          before: params.has("before")
            ? { time: params.get("before"), id: params.get("id") }
            : null,
        },
      }
    : await req.json().catch(() => null);
  const { action, data = {} } = input ?? {};
  if (
    !data ||
    typeof data !== "object" ||
    Array.isArray(data) ||
    (!read &&
      ![
        "list",
        "lookup",
        "publish",
        "edit",
        "heart",
        "bookmark",
        "remove",
        "rename",
        "hide",
        "unhide",
        "report",
        "block",
        "blocks",
        "unblock",
        "activity",
        "status",
      ].includes(action))
  )
    return fail(400);
  const run = (action: string, data: object) =>
    server.rpc("village_feed", { action, data, doc, token, csrf });
  try {
    for (const field of ["nickname", "reason"]) {
      if (action === "report") continue;
      if (data[field] !== undefined) {
        if (typeof data[field] !== "string" || data[field].length > 2048)
          return fail(422, "invalid");
        data[field] = clean(data[field]);
        if (!validText(data[field], field === "nickname"))
          return fail(422, "invalid");
      }
    }
    if (action === "activity" && data.confirm !== true)
      return fail(422, "invalid");
    if (action === "publish") {
      const state = await run("status", {
        operation: action,
        key: data.key,
        preflight: true,
        source: data.entry?.source,
        itemId: data.entry?.book?.itemId,
      });
      if (!state) return fail(401);
      if (!state.pending)
        return NextResponse.json(state, {
          headers: state.retryAfter
            ? { ...headers, "Retry-After": String(state.retryAfter) }
            : headers,
          status: state.error ? (codes[state.error] ?? 422) : 200,
        });
      const entry = await catalogue(
        data.entry?.source,
        data.entry?.book?.itemId,
        data.entry?.book?.link,
      );
      if (!entry) return fail(422, "edition");
      data.entry = entry;
    }
    const result = await run(action, data);
    if (!result) return fail(401);
    if (!read && !result.error && !result.pending && !result.retryAfter) notifyReaders(req,action);
    // Only the anonymous first page has a bounded, shared cache key.
    const cacheable = read && !req.nextUrl.search && Array.isArray(result.posts) &&
      !result.error && !result.erased && !result.retryAfter && result.mode !== "off";
    const response = NextResponse.json(result, {
      headers: cacheable ? {
        "Cache-Control": "public, max-age=0, must-revalidate",
        "Vercel-CDN-Cache-Control": "public, s-maxage=30",
      } : headers,
      status: result.error ? (codes[result.error] ?? 422) : 200,
    });
    if (result.retryAfter)
      response.headers.set("Retry-After", String(result.retryAfter));
    if (result.erased)
      response.cookies.set("village", "", {
        httpOnly: true,
        sameSite: "strict",
        secure: !server.local,
        path: "/api/library-notes/v1",
        maxAge: 0,
      });
    return response;
  } catch {
    return fail(503);
  }
}
