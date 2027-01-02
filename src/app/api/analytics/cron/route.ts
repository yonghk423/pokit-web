import { createRemoteJWKSet, jwtVerify } from "jose";
import { refreshAiTraffic } from "@/lib/analytics/growth/visibility";
import { loadGrowth, refreshHealth } from "@/lib/analytics/growth/feed";
import { authorized, Busy, dashboard, reply } from "@/lib/analytics/service";

const keys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const audience = "https://www.pokitstory.com/api/analytics/cron";

// Cloud Scheduler signs a short-lived ID token. No copied bearer secret in
// the job definition. Keep the existing check for a Vercel rollback.
async function scheduled(req: Request) {
  if (!process.env.K_SERVICE) return authorized(req, process.env.CRON_SECRET);
  const subject = process.env.POKIT_SCHEDULER_SUB;
  const token = req.headers.get("authorization")?.match(/^Bearer ([\w.-]+)$/)?.[1];
  if (!token || !subject || !/^\d{15,25}$/.test(subject)) return false;
  try {
    await jwtVerify(token, keys, {
      issuer: "https://accounts.google.com", audience, subject,
      algorithms: ["RS256"], requiredClaims: ["exp", "iat"], maxTokenAge: 3600,
    });
    return true;
  } catch {
    return false;
  }
}

export const maxDuration = 90;
export async function GET(req: Request) {
  if (!(await scheduled(req)))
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
