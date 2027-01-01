// Each slot is a singleton (one writer per day/source). The dotted namespace
// requires authentication even in the public Story CMS dataset.
import { projectId, dataset } from "../../sanity/env";
import { randomUUID } from "node:crypto";
export const prefix = "infra.v1.";
const base = "https://" + projectId + ".api.sanity.io/v2025-02-19/data/";
export class Busy extends Error {}
async function request(path: string, body: object, anonymous = false) {
  // Local reports can use the existing CMS credential for queries only.
  const token = process.env.INFRA_SANITY_TOKEN ||
    (process.env.NODE_ENV === "development" &&
      !process.env.VERCEL &&
      path.startsWith("query/") &&
      process.env.SANITY_API_WRITE_TOKEN);
  if (!anonymous && !token) throw Error("Missing infra credential");
  const r = await fetch(base + path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(!anonymous && { Authorization: "Bearer " + token }),
    },
    body: JSON.stringify(body),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(12000),
  });
  if (r.status === 409) throw new Busy();
  if (!r.ok) throw Error("Sanity " + r.status);
  return r.json();
}
export async function query<T>(
  groq: string,
  params: Record<string, unknown> = {},
  anonymous = false,
): Promise<T> {
  const { result } = await request(
    "query/" + dataset + "?perspective=published",
    { query: groq, params },
    anonymous,
  );
  return result;
}
export function mutate(mutations: object[]) {
  return request("mutate/" + dataset + "?visibility=sync&returnIds=false", {
    mutations,
  });
}
export type Slot = { id: string; payload: unknown; updated_at?: string };
export function documentFor({ id, payload, updated_at }: Slot) {
  if (
    !/^(aiTraffic|searchHealth|settings|latest|report:\d{4}-\d\d-\d\d|archive|milestones|source-seo:\d{4}-\d\d-\d\d|(?:baseline-geo|audit-(?:seo|geo|extra)|seo|geo|extra|status-(?:seo|geo|extra)):\d{4}-\d\d-\d\d)$/.test(
      id,
    )
  )
    throw Error("Invalid slot");
  return {
    _id: prefix + id.replace(":", "."),
    _type: "infraRecord",
    slot: id,
    recordedAt: updated_at ?? new Date().toISOString(),
    json: JSON.stringify(payload),
  };
}
export async function records(
  condition: string,
  params: Record<string, unknown> = {},
) {
  const rows = await query<
    { slot: string; json: string; recordedAt: string }[]
  >(
    '*[_type=="infraRecord" && _id in path("infra.v1.**") && (' +
      condition +
      ")] | order(slot desc){slot,json,recordedAt}",
    params,
  );
  return rows.map((r) => ({
    id: r.slot,
    payload: JSON.parse(r.json),
    updated_at: r.recordedAt,
  }));
}
const lock = prefix + "lock";
export async function acquire() {
  const owner = randomUUID();
  const current = await query<{ _rev: string; until: number } | null>(
    "*[_id==$id][0]{_rev,until}",
    { id: lock },
  );
  if (current && current.until > Date.now()) throw new Busy();
  const set = { owner, until: Date.now() + 120000 };
  await mutate([
    current
      ? { patch: { id: lock, ifRevisionID: current._rev, set } }
      : { create: { _id: lock, _type: "infraLock", ...set } },
  ]);
  const revision = await query<string | null>(
    "*[_id==$id && owner==$owner][0]._rev",
    { id: lock, owner },
  );
  if (!revision) throw new Busy();
  // Fence writes and release in the same transaction. An expired job cannot
  // overwrite a later owner's results or release its lock.
  return async (rows: Slot[] = []) => {
    await mutate([
      { patch: { id: lock, ifRevisionID: revision, set: { until: 0 } } },
      ...rows.map((row) => ({ createOrReplace: documentFor(row) })),
    ]);
  };
}
