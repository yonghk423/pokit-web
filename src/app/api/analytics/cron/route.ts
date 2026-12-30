import { refreshAiTraffic } from "@/lib/analytics/growth/visibility";
import { loadGrowth, refreshHealth } from "@/lib/analytics/growth/feed";
import { authorized, Busy, dashboard, reply } from "@/lib/analytics/service";

export const maxDuration = 90;
export async function GET(req: Request) {
  if (!authorized(req, process.env.CRON_SECRET))
    return reply({ ok: false }, 401);
  if (!process.env.ANALYTICS_GOOGLE_JSON)
    return reply({ ok: false, skipped: true });
  try {
    const [board, growth, traffic] = await Promise.allSettled([
      dashboard("run"),
      loadGrowth(true),
      refreshAiTraffic(),
    ]);
    if (board.status === "rejected") throw board.reason;
    const result = board.value;
    if (growth.status === "fulfilled") {
      await refreshHealth(growth.value, result.settings.web).catch(() =>
        console.warn("Search health update delayed"),
      );
    }
    const ok =
      traffic.status === "fulfilled" &&
      traffic.value &&
      growth.status === "fulfilled" &&
      growth.value.searchLive &&
      Object.values(result.snapshots).some((s) => s.success && !s.error);
    return reply({ ok }, ok ? 200 : 503);
  } catch (error) {
    return error instanceof Busy
      ? reply({ ok: true, skipped: true })
      : reply({ ok: false }, 503);
  }
}
