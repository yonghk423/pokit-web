import { z } from "zod";
import type { NextRequest } from "next/server";
import { linkAccess, rememberLink } from "@/lib/analytics/link";
import { publicBoard } from "@/lib/analytics/public";
import { imported } from "@/lib/analytics/import";
import {
  authorized,
  Busy,
  dashboard,
  reply,
  settingsSchema,
} from "@/lib/analytics/service";

export const maxDuration = 90;
const input = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("view") }),
  z.strictObject({ action: z.literal("lock") }),
  z.strictObject({ action: z.literal("run") }),
  z.strictObject({ action: z.literal("sync"), rows: imported }),
  z.strictObject({ action: z.literal("save"), settings: settingsSchema }),
]);
export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (
    req.headers.get("sec-fetch-site") === "cross-site" ||
    (origin &&
      (!URL.canParse(origin) ||
        new URL(origin).host !== req.headers.get("host")))
  )
    return reply({ error: "요청 출처를 확인해 주세요." }, 403);
  const admin = authorized(req, process.env.WORKSPACE_ADMIN_TOKEN);
  const access = admin ? undefined : await linkAccess(req);
  const visitor = !admin && !access;
  if (visitor && req.headers.has("authorization"))
    return reply({ error: "관리자 연결을 확인해 주세요." }, 401);
  if (
    req.headers.get("content-type")?.split(";")[0] !== "application/json" ||
    Number(req.headers.get("content-length")) > (admin ? 300000 : 80000)
  )
    return reply({ error: "요청 형식을 확인해 주세요." }, 400);
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return reply({ error: "지표 설정과 숫자 범위를 확인해 주세요." }, 400);
  const data = parsed.data;
  if (visitor && data.action !== "view")
    return reply({ error: "관리자 권한이 필요해요." }, 401);
  if (data.action === "lock")
    return access
      ? rememberLink(reply({ ok: true }), access.key, true)
      : reply({ ok: true });
  if (data.action === "sync" && !admin)
    return reply({ error: "허용되지 않은 요청이에요." }, 403);
  if (data.action === "sync" && process.env.ANALYTICS_GOOGLE_JSON)
    return reply({ error: "서버에서 수집해 주세요." }, 409);
  try {
    if (visitor) return reply(publicBoard(await dashboard("view")));
    const response = reply(
      await dashboard(
        data.action,
        data.action === "save" ? data.settings : undefined,
        data.action === "sync" ? data.rows : undefined,
      ),
    );
    return access?.issue ? await rememberLink(response, access.key) : response;
  } catch (error) {
    return error instanceof Busy
      ? reply(
          {
            error:
              "다른 수집이나 저장이 진행 중이에요. 잠시 후 다시 시도해 주세요.",
          },
          409,
        )
      : reply({ error: "저장소 연결과 서버 설정을 확인해 주세요." }, 503);
  }
}
