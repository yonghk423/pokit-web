import { reviewName } from "@/lib/ai/reviews";
import { timingSafeEqual } from "node:crypto";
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
  recentEvents,
  updateReview,
  reserveGeneration,
  workspaceConfig,
} from "@/lib/ai/store";

export const maxDuration = 60;
const input = z.discriminatedUnion("action", [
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
  z.strictObject({
    action: z.literal("status"),
    id: z.uuid(),
    status: z.enum(["received", "reviewing", "resolved"]),
  }),
]);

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
    if (data.action === "stats" || data.action === "status") {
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
