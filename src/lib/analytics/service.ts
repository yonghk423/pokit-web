import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { acquire, records } from "./sanity";
export { Busy } from "./sanity";
import { brief } from "./briefing";
import { collectTraffic } from "./traffic";
import { accessToken, collect, hasGoogleCredentials } from "./google";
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
      z
        .strictObject({
          id: z.enum(ids),
          visible: z.boolean(),
          ai: z.boolean().optional(), // Older clients may still submit this flag.
          alert: z.boolean(),
          priority: z.int().min(1).max(5),
          threshold: z.number().min(0.01).max(10000),
          minimum: z.int().min(0).max(1000000000),
          chart: z.enum(["line", "bar"]),
        })
        .transform(
          ({ id, visible, alert, priority, minimum, threshold, chart }) => ({
            id,
            visible,
            alert,
            priority,
            minimum,
            threshold,
            chart,
          }),
        ),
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
async function load(): Promise<Board> {
  const config = await records('slot in ["settings","latest"]');
  const history = await records('string::startsWith(slot,"report:")');
  const settings =
    (config.find((row) => row.id === "settings")?.payload as
      | Settings
      | undefined) ?? defaults();
  const snapshots =
    (config.find((row) => row.id === "latest")?.payload as
      | Board["snapshots"]
      | undefined) ?? {};
  for (const key of ["app", "web"] as const)
    if (snapshots[key]?.property !== settings[key]) delete snapshots[key];
  return {
    settings: settingsSchema.parse(settings),
    snapshots,
    reports: history.slice(0, 30).map((r) => {
      const { day, time, alerts } = r.payload as Report;
      return { day, time, alerts };
    }),
    google: hasGoogleCredentials(),
    scheduled: !!process.env.CRON_SECRET,
  };
}

export async function dashboard(
  action: "view" | "run" | "save" | "sync",
  settings?: Settings,
  imported?: Snapshot[],
) {
  if (action === "view") return load();
  const finish = await acquire();
  let committed = false;
  try {
    const updated_at = new Date().toISOString();
    if (action === "save") {
      await finish([
        { id: "settings", payload: settingsSchema.parse(settings), updated_at },
      ]);
      committed = true;
      return await load();
    }
    const board = await load();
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
    const web = snapshots.find((s) => s.source === "web");
    if (
      web?.end &&
      !web.error &&
      !imported &&
      token &&
      web.property === board.settings.web
    ) {
      try {
        web.traffic = await collectTraffic(await token, web.property, web.end);
      } catch {
        // A limited or failed report must never replace measured traffic with zeroes.
        web.traffic = board.snapshots.web?.traffic;
        console.warn("Story traffic update delayed");
      }
    }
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
      const report = brief(board);
      rows.push({ id: "report:" + report.day, payload: report, updated_at });
      board.reports = [
        report,
        ...board.reports.filter((r) => r.day !== report.day),
      ].slice(0, 30);
    }
    await finish(rows);
    committed = true;
    return board;
  } finally {
    if (!committed) await finish().catch(() => {}); // Expires even on transport failure.
  }
}
