import { z } from "zod";
import type { NextRequest } from "next/server";
import { readWorkspaceRequest } from "@/lib/ai/request";
import { linkAccess } from "@/lib/analytics/link";
import { dashboard, reply } from "@/lib/analytics/service";
import { exploreGoogle } from "@/lib/analytics/google";
import {
  interpret,
  maxExploreDays,
  views,
  type View,
  type Plan,
} from "@/lib/analytics/explore";
import { sourceIds } from "@/lib/analytics/model";

export const maxDuration = 60;
const plan = z.strictObject({
  source: z.enum(sourceIds),
  view: z.enum(Object.keys(views) as View[]),
  days: z.int(),
});
const input = plan.extend({
  days: z.int().min(1).max(maxExploreDays),
  until: z.iso.date().optional(),
  question: z.string().trim().max(200).optional(),
  analyze: z.boolean().optional(),
});
export async function POST(req: NextRequest) {
  const access = await linkAccess(req);
  if (req.headers.has("authorization") || access?.issue)
    return reply({ error: "전용 링크로 다시 연결해 주세요." }, 401);
  const raw = await readWorkspaceRequest(req);
  if (raw instanceof Response) return raw;
  const parsed = input.safeParse(raw);
  if (!parsed.success)
    return reply({ error: "기간과 질문을 확인해 주세요." }, 400);
  const { question, until, source, days, view, analyze } = parsed.data;
  if (analyze) return reply({ error: "지표 자동 분석은 종료됐어요." }, 410);
  const base: Plan = { source, days, view };
  const chosen = question ? interpret(question, base) : base;
  if (chosen.view === "network") chosen.source = "search";
  try {
    const board = await dashboard("view");
    const s = board.snapshots[chosen.source];
    if (!s?.end || !board.google)
      return reply(
        { error: "이 출처의 Google 연결과 첫 수집을 확인해 주세요." },
        409,
      );
    const data = await exploreGoogle(chosen, s, until);
    return reply(data);
  } catch {
    return reply(
      {
        error:
          "Google 상세 집계를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
      },
      503,
    );
  }
}
