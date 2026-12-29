import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { poses } from "@/lib/village-poses";
import { issuer } from "@/lib/village-live.mjs";
import { headers } from "../../rpc";
import { liveConfig } from "../../live-server";
import { derive } from "../../ai/guard";

const action = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("list") }),
  z.strictObject({
    action: z.literal("send"),
    text: z
      .string()
      .trim()
      .min(1)
      .max(300)
      .refine(
        (text) =>
          /[^\s\p{C}\p{Mn}]/u.test(text) &&
          !/[\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069]/u.test(text),
      ),
    request: z.uuid(),
    pose: z
      .int()
      .min(0)
      .max(poses.length - 1),
    share: z.boolean(),
  }),
  z.strictObject({
    action: z.enum(["remove", "block"]),
    id: z.string().regex(/^[1-9]\d{0,17}$/),
  }),
]);
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const fail = (status: number) =>
  Response.json({ error: "unavailable" }, { status, headers });

export async function POST(req: NextRequest) {
  const config = liveConfig(req);
  if (
    !config ||
    req.headers.get("origin") !== issuer ||
    req.headers.get("content-type") !== "application/json"
  )
    return fail(403);
  const size = Number(req.headers.get("content-length"));
  if (!Number.isSafeInteger(size) || size < 1 || size > 4096) return fail(413);
  const parsed = action.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400);
  const { action: operation, ...data } = parsed.data;
  const token = req.cookies.get("village")?.value;
  const doc = req.headers.get("x-village-view");
  const csrf = req.headers.get("x-village-csrf");
  if (
    (operation !== "list" || token || doc || csrf) &&
    (!token || !csrf || !z.guid().safeParse(doc).success)
  )
    return fail(401);
  try {
    const response = await fetch(
      "https://wvvtyaxsedpqiscogrwk.supabase.co/rest/v1/rpc/village_cafe_messages",
      {
        method: "POST",
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(8000),
        headers: { apikey: config.apikey, "Content-Type": "application/json" },
        body: JSON.stringify({
          proof: derive("public-chat"),
          session_hash: token ? hash(token) : null,
          document: doc,
          csrf_hash: csrf ? hash(csrf) : null,
          operation,
          data,
        }),
      },
    );
    if (!response.ok) return fail(503);
    const result = await response.json();
    if (!result) return fail(401);
    if (result.error) return fail(result.error === "slow" ? 429 : 403);
    if (!Array.isArray(result.messages)) return fail(503);
    // A retained, older WebView only knows the original six portraits.
    const messages =
      req.headers.get("x-cafe-cast") === "2"
        ? result.messages
        : result.messages.map((line: { pose: number }) =>
            line.pose < 6 ? line : { ...line, pose: 0 },
          );
    return Response.json({ messages }, { headers });
  } catch {
    return fail(503);
  }
}
