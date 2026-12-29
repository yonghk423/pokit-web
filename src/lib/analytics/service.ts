import { randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { createClient } from "@supabase/supabase-js";
import { brief } from "./briefing";
import { accessToken, collect } from "./google";
import {
  defaults,
  ids,
  sourceIds,
  type Board,
  type Settings,
  type Report,
  type Snapshot,
} from "./model";

const property = z.string().regex(/^(?:[1-9]\d{3,13})?$/);
export const settingsSchema = z.strictObject({
  app: property,
  web: property,
  widgets: z
    .array(
      z.strictObject({
        id: z.enum(ids),
        visible: z.boolean(),
        ai: z.boolean(),
        alert: z.boolean(),
        priority: z.int().min(1).max(5),
        threshold: z.number().min(0.01).max(10000),
        minimum: z.int().min(0).max(1000000000),
        chart: z.enum(["line", "bar"]),
      }),
    )
    .length(ids.length)
    .refine((list) => new Set(list.map((w) => w.id)).size === ids.length),
});
export function authorized(request: Request, secret?: string) {
  if (!secret || secret.length < 24) return false;
  const expected = Buffer.from("Bearer " + secret);
  const actual = Buffer.from(request.headers.get("authorization") ?? "");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
export function reply(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
      "Referrer-Policy": "no-referrer",
    },
  });
}
const table = "pokit_analytics";
function database() {
  const url = process.env.WORKSPACE_SUPABASE_URL;
  const key = process.env.WORKSPACE_SUPABASE_SERVICE_KEY;
  if (!url || !key) throw new Error("Storage missing");
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      fetch: (url, init) =>
        fetch(url, {
          ...init,
          cache: "no-store",
          signal: AbortSignal.timeout(6500),
        }),
    },
  });
}
type Database = ReturnType<typeof database>;
async function load(db: Database): Promise<Board> {
  const [config, history] = await Promise.all([
    db
      .from(table)
      .select("id,payload")
      .in("id", ["settings", "latest"])
      .throwOnError(),
    db
      .from(table)
      .select("payload")
      .like("id", "report:%")
      .order("id", { ascending: false })
      .limit(30)
      .throwOnError(),
  ]);
  const settings: Settings =
    config.data.find((row) => row.id === "settings")?.payload ?? defaults();
  const snapshots: Board["snapshots"] =
    config.data.find((row) => row.id === "latest")?.payload ?? {};
  for (const key of ["app", "web"] as const)
    if (snapshots[key]?.property !== settings[key]) delete snapshots[key];
  return {
    settings,
    snapshots,
    reports: history.data.map((r) => r.payload as Report),
    google: !!process.env.ANALYTICS_GOOGLE_JSON,
    ai: !!process.env.WORKSPACE_OPENAI_KEY,
    scheduled: !!process.env.CRON_SECRET,
  };
}
export class Busy extends Error {}
export async function dashboard(
  action: "view" | "run" | "save" | "sync",
  settings?: Settings,
  imported?: Snapshot[],
) {
  const db = database();
  if (action === "view") return load(db);
  const owner = randomUUID();
  const lease = await db
    .rpc("pokit_analytics_claim", { owner_id: owner })
    .throwOnError();
  if (!lease.data) throw new Busy();
  try {
    const updated_at = new Date().toISOString();
    if (action === "save") {
      await db
        .from(table)
        .upsert({
          id: "settings",
          payload: settingsSchema.parse(settings),
          updated_at,
        })
        .throwOnError();
      return await load(db);
    }
    const board = await load(db);
    const token = board.google ? accessToken() : undefined;
    const snapshots =
      imported ??
      (token
        ? await Promise.all(
            sourceIds.map((key) =>
              collect(
                key,
                key === "search" ? "" : board.settings[key],
                token,
                board.snapshots[key],
              ),
            ),
          )
        : Object.values(board.snapshots));
    for (const snapshot of snapshots) {
      const source = snapshot.source;
      const expected =
        source === "search"
          ? "https://www.pokitstory.com/"
          : board.settings[source];
      if (snapshot.property !== expected) throw new Error("Property mismatch");
      const old = board.snapshots[source];
      board.snapshots[source] =
        snapshot.error && old?.success
          ? { ...old, error: snapshot.error, checked: snapshot.checked }
          : snapshot;
    }
    const rows: { id: string; payload: unknown; updated_at: string }[] = [
      { id: "latest", payload: board.snapshots, updated_at },
    ];
    if (snapshots.some((s) => !s.error)) {
      const report = await brief(board, token);
      rows.push({ id: "report:" + report.day, payload: report, updated_at });
      board.reports = [
        report,
        ...board.reports.filter((r) => r.day !== report.day),
      ].slice(0, 30);
    }
    await db.from(table).upsert(rows).throwOnError();
    return board;
  } finally {
    // Release only this invocation's lease, including on validation and network errors.
    await db
      .from(table)
      .update({ updated_at: "1970-01-01T00:00:00Z" })
      .eq("id", "lease")
      .eq("payload", JSON.stringify(owner));
  }
}
