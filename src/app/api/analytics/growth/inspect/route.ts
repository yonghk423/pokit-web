import { z } from "zod";
import type { NextRequest } from "next/server";
import { authorized, reply } from "@/lib/analytics/service";
import { linkAccess } from "@/lib/analytics/link";
import { accessToken } from "@/lib/analytics/google";
import { inspect, allowedPath, maps } from "@/lib/analytics/growth/inspection";
const input = z.strictObject({ path: z.string().refine(allowedPath) });
export async function POST(req: NextRequest) {
  const admin = authorized(req, process.env.WORKSPACE_ADMIN_TOKEN);
  const access = admin ? undefined : await linkAccess(req);
  if (!admin && (!access || access.issue)) return reply({ ok: false }, 401);
  if (
    req.headers.get("content-type")?.split(";")[0] !== "application/json" ||
    Number(req.headers.get("content-length")) > 4096
  )
    return reply({ ok: false }, 400);
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return reply({ ok: false }, 400);
  try {
    const token = await accessToken();
    const [check, sitemaps] = await Promise.all([
      inspect(token, parsed.data.path),
      maps(token).catch(() => null),
    ]);
    return reply({ check, sitemaps });
  } catch {
    return reply({ ok: false }, 503);
  }
}
