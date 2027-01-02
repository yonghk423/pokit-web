import { after } from "next/server";
import { randomUUID } from "node:crypto";
import { EncryptJWT } from "jose";
import { audience, issuer, realtimeUrl, topic } from "@/lib/village-live.mjs";

export function liveConfig(req: Request) {
  const key = process.env.VILLAGE_OBSERVER_KEY;
  const apikey = process.env.VILLAGE_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (process.env.NODE_ENV !== "production" || (process.env.POKIT_CLOUD_RUN ?? process.env.VERCEL_ENV) !== "production" ||
      req.headers.get("host") !== "www.pokitstory.com" ||
      !apikey?.startsWith("sb_publishable_") || !key || !/^[a-f0-9]{64}$/.test(key)) return;
  return { apikey, secret: Buffer.from(key, "hex") };
}

// This badge conveys no app permissions. No session, auth ID, email, IP,
// post text or plaintext nickname is ever sent to a Realtime channel.
export function badge(secret: Uint8Array, kind: "probe" | "visitor", nickname?: string) {
  return new EncryptJWT({ kind, nickname })
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setIssuer(issuer).setAudience(audience).setJti(randomUUID())
    .setIssuedAt().setExpirationTime(kind === "visitor" ? "15m" : "1m")
    .encrypt(secret);
}

export function notifyReaders(req: Request, action: string) {
  if (!["publish", "edit", "remove", "heart", "rename", "activity"].includes(action)) return;
  const config = liveConfig(req);
  if (!config) return;
  // Feed writes must still succeed when Realtime is unavailable.
  after(async () => {
    try {
      const url = new URL(realtimeUrl);
      url.protocol = "https:";
      const result = await fetch(url.href + "/api/broadcast", {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(3000),
        headers: { apikey: config.apikey, "Content-Type": "application/json" },
        body: JSON.stringify({ messages: [{ topic, event: "feed", payload: {} }] }),
      });
      if (!result.ok) console.warn("Village notification unavailable", result.status);
    } catch {
      console.warn("Village notification unavailable");
    }
  });
}
