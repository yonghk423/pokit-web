import { NextResponse, type NextRequest } from "next/server";

const path = "/api/library-chat";
const cookie = "daylight_inquiry";

export function session(req: NextRequest) {
  const value = req.cookies.get(cookie)?.value;
  return value && /^[a-f0-9]{64}$/.test(value) ? value : null;
}

export function freshSession() {
  const result = NextResponse.json({ messages: [] }, { headers: { "Cache-Control": "private, no-store" } });
  const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, "0")).join("");
  result.cookies.set(cookie, token, {
    path,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 30 * 86400,
  });
  return result;
}

export function sameSite(req: NextRequest) {
  const origin = req.headers.get("origin");
  return (
    req.headers.get("x-library-chat") === "1" &&
    (!origin || (URL.canParse(origin) && new URL(origin).host === req.headers.get("host"))) &&
    !["cross-site", "same-site"].includes(req.headers.get("sec-fetch-site") || "")
  );
}


// Only bootstrap a new conversation here. Existing sessions still need the relay.
export function bootstrapChat(req: NextRequest) {
  if (req.method !== "GET" || req.nextUrl.pathname !== path || !sameSite(req) || session(req)) return;
  return freshSession();
}
