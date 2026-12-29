import { z } from "zod";
import type { NextRequest } from "next/server";
import { authorized, Busy, reply } from "@/lib/analytics/service";
import { linkAccess } from "@/lib/analytics/link";
import { documentFor, mutate } from "@/lib/analytics/sanity";
import { accessToken } from "@/lib/analytics/google";
import { runAgent, state } from "@/lib/analytics/growth/orchestrate";
import { inspect, allowedPath, maps } from "@/lib/analytics/growth/inspection";
import { dateIn } from "@/lib/analytics/model";
export const maxDuration = 90;
const target = z.number().positive().max(1000);
const rate = target.max(100);
const input = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("run") }),
  z.strictObject({
    action: z.literal("inspect"),
    path: z.string().refine(allowedPath),
  }),
  z.strictObject({
    action: z.literal("targets"),
    targets: z.strictObject({
      active: target,
      newUsers: target,
      clicks: target,
      store: rate,
      geo: rate,
    }),
  }),
  z.strictObject({
    action: z.literal("vote"),
    date: z.iso.date(),
    vote: z.enum(["approve", "reject"]),
  }),
]);
async function execute() {
  try {
    return reply({ ok: true, status: await runAgent() });
  } catch (e) {
    return reply({ ok: false }, e instanceof Busy ? 409 : 503);
  }
}
export async function GET(req: NextRequest) {
  if (req.headers.has("authorization"))
    return authorized(req, process.env.CRON_SECRET)
      ? execute()
      : reply({ ok: false }, 401);
  try {
    return reply(await state());
  } catch {
    return reply({ ok: false }, 503);
  }
}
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
  const body = parsed.data;
  if (body.action === "run") return execute();
  try {
    if (body.action === "inspect") {
      const token = await accessToken();
      const [check, sitemaps] = await Promise.all([
        inspect(token, body.path),
        maps(token).catch(() => null),
      ]);
      return reply({ check, sitemaps });
    }
    if (body.action === "vote") {
      const r = (await state()).runs.find((v) => v.date === body.date);
      if (
        !r ||
        r.decision.proposal === "none" ||
        r.target < dateIn("Asia/Seoul")
      )
        return reply({ ok: false }, 409);
      await mutate([
        {
          create: documentFor({ id: "vote:" + body.date, payload: body.vote }),
        },
      ]);
    } else
      await mutate([
        {
          createOrReplace: documentFor({
            id: "growthTargets",
            payload: body.targets,
          }),
        },
      ]);
    return reply(await state());
  } catch (e) {
    return reply({ ok: false }, e instanceof Busy ? 409 : 503);
  }
}
