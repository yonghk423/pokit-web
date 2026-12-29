import { z } from "zod";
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
  z.strictObject({ action: z.literal("run") }),
  z.strictObject({ action: z.literal("sync"), rows: imported }),
  z.strictObject({ action: z.literal("save"), settings: settingsSchema }),
]);
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (
    req.headers.get("sec-fetch-site") === "cross-site" ||
    (origin &&
      (!URL.canParse(origin) ||
        new URL(origin).host !== req.headers.get("host")))
  )
    return reply({ error: "요청 출처를 확인해 주세요." }, 403);
  if (!authorized(req, process.env.WORKSPACE_ADMIN_TOKEN))
    return reply({ error: "관리자 키를 확인해 주세요." }, 401);
  if (
    req.headers.get("content-type")?.split(";")[0] !== "application/json" ||
    Number(req.headers.get("content-length")) > 80000
  )
    return reply({ error: "요청 형식을 확인해 주세요." }, 400);
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return reply({ error: "지표 설정과 숫자 범위를 확인해 주세요." }, 400);
  const data = parsed.data;
  if (data.action === "sync" && process.env.ANALYTICS_GOOGLE_JSON)
    return reply({ error: "서버에서 수집해 주세요." }, 409);
  try {
    return reply(
      await dashboard(
        data.action,
        data.action === "save" ? data.settings : undefined,
        data.action === "sync" ? data.rows : undefined,
      ),
    );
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
