import { z } from "zod";
import { designNotification, recentDesignReviews } from "./design-reviews";
import { fail } from "./request";
import {
  queueUiReview,
  recentEvents,
  updateReview,
  workspaceConfig,
} from "./store";

export const adminInput = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("stats") }),
  z.strictObject({ action: z.literal("design-list") }),
  z.strictObject({
    action: z.literal("design-share"),
    number: z.number().int().positive(),
    sha: z.string().regex(/^[a-f0-9]{40}$/),
    approved: z.literal(true),
    test: z.boolean().default(false),
  }),
  z.strictObject({
    action: z.literal("status"),
    id: z.uuid(),
    status: z.enum(["received", "reviewing", "resolved"]),
  }),
]);

export type AdminAction = z.input<typeof adminInput>;

// Both API routes authenticate the caller before dispatching an admin action.
export async function adminResponse(data: z.infer<typeof adminInput>) {
  const config = workspaceConfig();
  if (data.action === "design-list" || data.action === "design-share") {
    const reviews = await recentDesignReviews(true).catch(() => null);
    if (!reviews)
      return fail(502, "GitHub의 최신 검토 내역을 확인할 수 없습니다.");
    if (data.action === "design-list")
      return Response.json(
        { reviews, slack: config.slack },
        { headers: { "Cache-Control": "no-store" } },
      );
    if (!config.slack) return fail(503, "Slack 연결을 확인해 주세요.");
    const review = reviews.find(
      (r) => r.number === data.number && r.sha === data.sha,
    );
    if (!review)
      return fail(409, "검토 내역이 변경되었습니다. 다시 조회해 주세요.");
    const event = designNotification(review, data.test);
    await queueUiReview(event);
    return Response.json({ queued: true, id: event.id });
  }
  if (data.action === "status") await updateReview(data.id, data.status);
  return Response.json(
    { events: await recentEvents() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
