import { createHmac, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { locales } from "@/i18n/config";
import { ages, countries, genders, messageLimit } from "@/lib/library-chat";

const path = "/api/library-chat";
const cookie = "daylight_inquiry";
const profile = z
  .object({
    locale: z.enum(locales),
    source: z.enum(["web", "webview"]),
    country: z.union([z.literal(""), z.enum(countries)]),
    gender: z.union([z.literal(""), z.enum(genders)]),
    age: z.union([z.literal(""), z.enum(ages)]),
    consent: z.literal(true),
  })
  .strict();
const message = z
  .object({
    id: z.string().uuid(),
    body: z
      .string()
      .trim()
      .min(1)
      .max(messageLimit)
      .refine((text) => !text.includes("\0")),
    profile: profile.optional(),
  })
  .strict();

function response(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}
function fail(status: number) {
  return response({ ok: false }, status);
}

function session(req: NextRequest) {
  const value = req.cookies.get(cookie)?.value;
  return value && /^[a-f0-9]{64}$/.test(value) ? value : null;
}

function freshSession() {
  const result = response({ messages: [] });
  result.cookies.set(cookie, randomBytes(32).toString("hex"), {
    path,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 30 * 86400,
  });
  return result;
}

async function relay(req: NextRequest, token: string, data?: z.infer<typeof message>) {
  // A dedicated development key avoids granting a local browser server database access.
  // Production can use its existing web workspace credentials without forwarding them.
  const workspace = process.env.WORKSPACE_SUPABASE_URL?.replace(/\/$/, "");
  const service = process.env.WORKSPACE_SUPABASE_SERVICE_KEY;
  const url = process.env.DAYLIGHT_CHAT_URL || (workspace && workspace + "/functions/v1/daylight-chat");
  const key =
    process.env.DAYLIGHT_CHAT_KEY ||
    (service &&
      service.length >= 32 &&
      createHmac("sha256", service).update("daylight-chat:relay:v1").digest("hex"));
  if (!key || key.length < 32 || !url) return fail(503);
  const digest = (value: string) => createHmac("sha256", key).update(value).digest("hex");
  const ip = req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || "local";
  try {
    const res = await fetch(url + "/chat", {
      method: "POST",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(17000),
      headers: { "content-type": "application/json", "x-daylight-chat": key },
      body: JSON.stringify({
        owner: digest("ticket:" + token),
        network: digest("network:" + new Date().toISOString().slice(0, 10) + ":" + ip),
        message: data,
        latest: !data ? z.string().uuid().safeParse(req.headers.get("x-chat-latest")).data : undefined,
      }),
    });
    if (!res.ok) return fail([409, 429, 502].includes(res.status) ? res.status : 503);
    const value = await res.json();
    if (data) return value.sent === true ? response({ sent: true }) : fail(502);
    if (value.unchanged === true) return response({ unchanged: true });
    return Array.isArray(value.messages) ? response({ messages: value.messages }) : fail(502);
  } catch {
    return fail(503);
  }
}

function sameSite(req: NextRequest) {
  const origin = req.headers.get("origin");
  return (
    req.headers.get("x-library-chat") === "1" &&
    (!origin || (URL.canParse(origin) && new URL(origin).host === req.headers.get("host"))) &&
    !["cross-site", "same-site"].includes(req.headers.get("sec-fetch-site") || "")
  );
}

export function GET(req: NextRequest) {
  if (!sameSite(req)) return fail(403);
  const token = session(req);
  return token ? relay(req, token) : freshSession();
}

// Starting a separate inquiry rotates the unguessable cookie. The browser never chooses a Slack thread.
export function DELETE(req: NextRequest) {
  return sameSite(req) ? freshSession() : fail(403);
}

export async function POST(req: NextRequest) {
  if (!sameSite(req)) return fail(403);
  const token = session(req);
  if (!token) return fail(409);
  if (req.headers.get("content-type")?.split(";")[0] !== "application/json") return fail(415);
  if (!req.body || Number(req.headers.get("content-length")) > 8192) return fail(413);
  const reader = req.body.getReader();
  const decoder = new TextDecoder();
  let size = 0,
    raw = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 8192) {
        await reader.cancel();
        return fail(413);
      }
      raw += decoder.decode(value, { stream: true });
    }
    const parsed = message.safeParse(JSON.parse(raw + decoder.decode()));
    if (!parsed.success) return fail(400);
    return relay(req, token, parsed.data);
  } catch {
    return fail(400);
  }
}
