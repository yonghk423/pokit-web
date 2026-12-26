import { designNotification, recentDesignReviews } from "@/lib/ai/design-reviews";
import { reviewName } from "@/lib/ai/reviews";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { generateBrief, formatSuggestion } from "@/lib/ai/openai";
import {
  briefSchema,
  roles,
  systemPrompt,
  template,
  examples,
} from "@/lib/ai/brief";
import {
  record,
  queueUiReview,
  recentEvents,
  updateReview,
  reserveGeneration,
  workspaceConfig,
} from "@/lib/ai/store";
import { describePin, uiPinHash, uiPinSchema, uiReviewTarget } from "@/lib/ai/ui-pin";

export const maxDuration = 60;
const input = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("ui-draft"),
    pin: uiPinSchema,
    comment: z.string().trim().min(1).max(500),
  }),
  z.strictObject({
    action: z.literal("ui-send"),
    pin: uiPinSchema,
    comment: z.string().trim().min(1).max(500),
    document: z.string().min(1).max(1800),
    id: z.uuid(),
    expires: z.number().int(),
    signature: z.string().regex(/^[a-f0-9]{64}$/),
  }),
  z.strictObject({
    action: z.literal("generate"),
    request: z.string().trim().min(3).max(800),
    useTemplate: z.boolean(),
  }),
  z.strictObject({
    action: z.literal("feedback"),
    target: z
      .string()
      .max(96)
      .refine((value) => !!reviewName(value))
      .optional(),
    rating: z.number().int().min(1).max(5),
    role: z.enum(roles),
    comment: z.string().trim().max(500),
    mode: z.enum(["ai", "sample", "template", "imported", "shared"]),
  }),
  z.strictObject({
    action: z.literal("suggest"),
    formatWithAI: z.literal(true).optional(),
    shareWithSlack: z.literal(true).optional(),
    target: z
      .string()
      .max(96)
      .refine((value) => !value.startsWith("brief-") && !!reviewName(value)),
    comment: z.string().trim().min(1).max(500),
    role: z.enum(roles),
  }),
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

function signUiDraft(key: string, id: string, expires: number, hash: string, comment: string, document: string) {
  return createHmac("sha256", key)
    .update(JSON.stringify(["pokit-ui-feedback", id, expires, hash, comment, document]))
    .digest("hex");
}

function fail(status: number, error: string) {
  return Response.json({ error }, { status });
}

// Instance-local burst protection. The paid generation budget is shared in Postgres.
const bursts = new Map<string, { until: number; count: number }>();
function tooFrequent(req: Request) {
  const address =
    (process.env.VERCEL ? req.headers.get("x-vercel-forwarded-for") : null) ??
    "local";
  const now = Date.now();
  for (const [ip, entry] of bursts) if (entry.until <= now) bursts.delete(ip);
  const entry = bursts.get(address) ?? { until: now + 60000, count: 0 };
  bursts.set(address, entry);
  return ++entry.count > 20;
}

async function webhook(url: string, payload: object, timeout: number) {
  const response = await fetch(url, {
    method: "POST",
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(timeout),
    headers: {
      "Content-Type": "application/json",
      "X-Workspace-Token": process.env.WORKSPACE_N8N_TOKEN!,
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error("Workflow failed");
  return response;
}

async function readInput(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let raw = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 8192) {
      await reader.cancel();
      return null;
    }
    raw += decoder.decode(value, { stream: true });
  }
  return JSON.parse(raw + decoder.decode());
}

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  // Next may reconstruct req.url with an internal hostname behind the proxy.
  if (
    origin &&
    (!URL.canParse(origin) ||
      new URL(origin).host !== req.headers.get("host") ||
      req.headers.get("sec-fetch-site") === "cross-site")
  )
    return fail(403, "허용되지 않은 요청입니다.");
  if (req.headers.get("content-type")?.split(";")[0] !== "application/json")
    return fail(415, "JSON 형식으로 전송하십시오.");
  if (tooFrequent(req)) return fail(429, "잠시 후 다시 시도하십시오.");
  const size = Number(req.headers.get("content-length"));
  if (!req.body || size > 8192) return fail(413, "요청 크기를 확인하십시오.");
  const parsed = input.safeParse(await readInput(req.body).catch(() => null));
  if (!parsed.success) return fail(400, "입력 내용을 확인하십시오.");
  const data = parsed.data;
  const config = workspaceConfig();
  const created_at = new Date().toISOString();
  try {
    if (data.action === "ui-draft" || data.action === "ui-send") {
      const hash = uiPinHash(data.pin);
      // Leave room for the generated document within the existing feedback column.
      if (hash.length > 1000) return fail(400, "선택한 화면 정보가 너무 깁니다. 다른 예시에서 다시 선택해 주세요.");
      const apiKey = process.env.WORKSPACE_OPENAI_KEY;
      if (data.action === "ui-draft") {
        let document: string;
        if (apiKey && config.store !== "off") {
          if (!(await reserveGeneration()))
            return fail(429, "일일 AI 생성 한도에 도달했습니다.");
          try {
            document = await formatSuggestion(describePin(data.pin), data.comment, apiKey);
          } catch {
            return fail(502, "AI 문서를 만들지 못했습니다. 다시 시도해 주세요.");
          }
        } else if (config.store === "local") {
          document = "대상 · " + describePin(data.pin) + "\n개선 의견 · " + data.comment;
        } else {
          return fail(503, "UI 피드백용 AI 연결을 확인해 주세요.");
        }
        if (hash.length + 1 + document.length > 1800)
          return fail(502, "정리한 문서가 너무 깁니다. 의견을 줄여 다시 시도해 주세요.");
        const canSend = Boolean(apiKey && config.slack);
        const id = randomUUID();
        const expires = Date.now() + 30 * 60 * 1000;
        return Response.json({
          document, canSend, formatted: Boolean(apiKey), id, expires,
          signature: canSend && apiKey
            ? signUiDraft(apiKey, id, expires, hash, data.comment, document)
            : null,
        });
      }
      if (!config.slack || !apiKey)
        return fail(503, "Slack 전송 연결을 확인해 주세요.");
      const expected = signUiDraft(apiKey, data.id, data.expires, hash, data.comment, data.document);
      if (data.expires <= Date.now() ||
          !timingSafeEqual(Buffer.from(data.signature), Buffer.from(expected)))
        return fail(403, "정리본 확인이 만료되었거나 내용이 변경됐습니다. 다시 정리해 주세요.");
      await queueUiReview({
        id: data.id,
        created_at,
        kind: "feedback",
        mode: "shared",
        role: "선택 안 함",
        review_target: uiReviewTarget,
        review_status: "received",
        comment: data.comment,
        share_suggestion: true,
        suggestion_document: hash + "\n" + data.document,
      });
      return Response.json({ queued: true });
    }
    if (data.action === "stats" || data.action === "status" ||
        data.action === "design-share" || data.action === "design-list") {
      const secret = process.env.WORKSPACE_ADMIN_TOKEN;
      const expected = Buffer.from("Bearer " + secret);
      const actual = Buffer.from(req.headers.get("authorization") ?? "");
      if (
        !secret ||
        secret.length < 24 ||
        expected.length !== actual.length ||
        !timingSafeEqual(expected, actual)
      )
        return fail(401, "관리자 키를 확인하십시오.");
      if (data.action === "design-list" || data.action === "design-share") {
        const reviews = await recentDesignReviews(true).catch(() => null);
        if (!reviews) return fail(502, "GitHub의 최신 검토 내역을 확인할 수 없습니다.");
        if (data.action === "design-list")
          return Response.json({ reviews, slack: config.slack }, { headers: { "Cache-Control": "no-store" } });
        if (!config.slack) return fail(503, "Slack 연결을 확인해 주세요.");
        const review = reviews.find(r => r.number === data.number && r.sha === data.sha);
        if (!review) return fail(409, "검토 내역이 변경되었습니다. 다시 조회해 주세요.");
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
    if (data.action === "feedback" || data.action === "suggest") {
      if (config.store === "off")
        return fail(503, "의견 저장소가 연결되지 않았습니다.");
      const { role, comment } = data;
      const rating = data.action === "feedback" ? data.rating : undefined;
      const mode = data.action === "feedback" ? data.mode : "shared";
      const share =
        data.action === "suggest" &&
        data.shareWithSlack === true &&
        config.slack;
      let document: string | undefined;
      if (
        data.action === "suggest" &&
        share &&
        data.formatWithAI &&
        process.env.WORKSPACE_OPENAI_KEY
      ) {
        try {
          if (await reserveGeneration())
            document = await formatSuggestion(
              reviewName(data.target)!,
              comment,
              process.env.WORKSPACE_OPENAI_KEY,
            );
        } catch {
          console.warn(
            "[workspace] Suggestion formatting unavailable, queueing original",
          );
        }
      }
      await record({
        kind: "feedback",
        share_suggestion: share,
        suggestion_document: document,
        review_target: data.target,
        review_status: "received",
        created_at,
        rating,
        role,
        comment,
        mode,
      });
      // The authenticated n8n schedule owns initial delivery and retries.
      if (!config.slack && config.notify) {
        // The optional n8n webhook receives metadata only.
        await webhook(
          process.env.WORKSPACE_FEEDBACK_URL!,
          { role, rating, mode, created_at },
          4000,
        ).catch(() => console.warn("[workspace] Feedback notification failed"));
      }
      return Response.json({
        saved: true,
        queued: config.slack,
        formatted: !!document,
      });
    }
    const started = Date.now();
    const isExample = examples.some((e) => e.request === data.request);
    const mode = data.useTemplate ? (isExample ? "sample" : "template") : "ai";
    let plan;
    if (mode === "ai") {
      if (!config.live)
        return fail(503, "AI 연결을 확인하거나 템플릿으로 작성하십시오.");
      if (!(await reserveGeneration()))
        return fail(
          429,
          "일일 AI 생성 한도에 도달했습니다. 템플릿으로 작성할 수 있습니다.",
        );
      try {
        if (process.env.WORKSPACE_OPENAI_KEY) {
          plan = await generateBrief(
            data.request,
            process.env.WORKSPACE_OPENAI_KEY,
          );
        } else {
          const response = await webhook(
            process.env.WORKSPACE_GENERATE_URL!,
            { instructions: systemPrompt(), request: data.request },
            42000,
          );
          const result = await response.json();
          plan = briefSchema.parse(
            typeof result.plan === "string"
              ? JSON.parse(result.plan)
              : result.plan,
          );
        }
      } catch {
        return fail(
          502,
          "AI 기획서 생성에 실패했습니다. 다시 시도하거나 템플릿으로 작성하십시오.",
        );
      }
    } else plan = template(data.request);
    if (config.store !== "off") {
      await record({
        kind: "generation",
        created_at,
        mode,
        duration_ms: Date.now() - started,
      }).catch(() => console.warn("[workspace] Unable to record generation"));
    }
    return Response.json({ plan, mode });
  } catch {
    return fail(
      503,
      "저장소에 연결하지 못했습니다. 잠시 후 다시 시도하십시오.",
    );
  }
}
