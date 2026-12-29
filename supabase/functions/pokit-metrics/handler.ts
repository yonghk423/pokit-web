import { createHash, timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";

type Config = { database: string; key: string; tokenHash: string };
const uuid = "[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}";
const owner = new RegExp("^" + uuid + "$");
const release = new RegExp(
  "^pokit_analytics[?]id=eq[.]lease&payload=eq[.]%22" + uuid + "%22$",
);
const save = "pokit_analytics?on_conflict=id";
const read = [
  "pokit_analytics?select=id,payload&id=in.(settings,latest)",
  "pokit_analytics?select=payload&id=like.report*&order=id.desc&limit=30",
];
const deny = (status: number) =>
  new Response(null, { status, headers: { "Cache-Control": "no-store" } });
function isRow(value: unknown, id: RegExp) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return (
    Object.keys(row).length === 3 &&
    typeof row.id === "string" &&
    id.test(row.id) &&
    typeof row.updated_at === "string" &&
    Number.isFinite(Date.parse(row.updated_at)) &&
    row.payload != null &&
    typeof row.payload === "object" &&
    !Array.isArray(row.payload)
  );
}
function allowed(method: string, resource: string, data: unknown) {
  if (method === "GET") return read.includes(resource);
  if (method === "POST" && resource === save) {
    if (!Array.isArray(data)) return isRow(data, /^settings$/);
    return (
      (data.length === 1 ||
        (data.length === 2 && isRow(data[1], /^report:\d{4}-\d{2}-\d{2}$/))) &&
      isRow(data[0], /^latest$/)
    );
  }
  if (
    !data ||
    typeof data !== "object" ||
    Array.isArray(data) ||
    Object.keys(data).length !== 1
  )
    return false;
  if (
    method === "POST" &&
    resource === "rpc/pokit_analytics_claim" &&
    "owner_id" in data
  )
    return typeof data.owner_id === "string" && owner.test(data.owner_id);
  return (
    method === "PATCH" &&
    release.test(resource) &&
    "updated_at" in data &&
    data.updated_at === "1970-01-01T00:00:00Z"
  );
}
// Authenticate the existing web server identity, then accept only the dashboard's
// exact queries. Never forward caller headers, free-form filters or arbitrary RPCs.
export function metricsHandler(config: Config, request = fetch) {
  return async (req: Request) => {
    const token = req.headers.get("apikey");
    if (
      !token ||
      token.length < 32 ||
      !config.key ||
      !/^[a-f0-9]{64}$/.test(config.tokenHash) ||
      !timingSafeEqual(
        createHash("sha256").update(token).digest(),
        Buffer.from(config.tokenHash, "hex"),
      )
    )
      return deny(401);
    const url = new URL(req.url);
    const path = url.pathname.replace(/^\/pokit-metrics(?=\/)/, "");
    if (!path.startsWith("/rest/v1/")) return deny(404);
    if (!["GET", "POST", "PATCH"].includes(req.method)) return deny(404);
    const resource = path.slice("/rest/v1/".length) + url.search;
    if (Number(req.headers.get("content-length")) > 131072) return deny(413);
    let data: unknown;
    if (req.method !== "GET") {
      const raw = await req.text();
      if (raw.length > 131072) return deny(413);
      try {
        data = JSON.parse(raw);
      } catch {
        return deny(400);
      }
    }
    if (!allowed(req.method, resource, data)) return deny(404);
    try {
      const r = await request(config.database + "/rest/v1/" + resource, {
        method: req.method,
        redirect: "error",
        signal: AbortSignal.timeout(4000),
        headers: {
          apikey: config.key,
          "Content-Type": "application/json",
          ...(!config.key.startsWith("sb_secret_") && {
            Authorization: "Bearer " + config.key,
          }),
          ...(resource === save && { Prefer: "resolution=merge-duplicates" }),
        },
        body: data === undefined ? undefined : JSON.stringify(data),
      });
      if (!r.ok) return deny(502);
      return new Response(r.body, {
        status: r.status,
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "private, no-store",
        },
      });
    } catch {
      return deny(503);
    }
  };
}
