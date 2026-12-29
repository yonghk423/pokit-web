import { review } from "@/lib/analytics/growth/review";
import { authorized, Busy, reply } from "@/lib/analytics/service";
export const maxDuration = 90;
async function run(req: Request, secret?: string) {
  if (!authorized(req, secret)) return reply({ ok: false }, 401);
  try {
    return reply({ ok: true, status: await review() });
  } catch (error) {
    return reply({ ok: false }, error instanceof Busy ? 409 : 503);
  }
}
export function GET(req: Request) {
  return run(req, process.env.CRON_SECRET);
}
export function POST(req: Request) {
  return run(req, process.env.WORKSPACE_ADMIN_TOKEN);
}
