import { NextRequest, NextResponse } from "next/server";
import { headers, target } from "../rpc";
import { liveConfig, badge } from "../live-server";
import { randomUUID } from "node:crypto";
import { EncryptJWT } from "jose";
import { issuer } from "@/lib/village-live.mjs";

const unavailable = (status: number) => NextResponse.json({ error: "unavailable" }, { status, headers });

// A live socket alone does not prove the production reporter is deployed.
export async function GET(req: Request) {
  const config = liveConfig(req);
  if (!config) return unavailable(404);
  return NextResponse.json({ proof: await badge(config.secret, "probe") }, { headers });
}

export async function POST(req: NextRequest) {
  const config = liveConfig(req);
  if (!config || req.headers.get("origin") !== issuer ||
      req.headers.get("content-type") !== "application/json") return unavailable(403);
  const doc = req.headers.get("x-village-view");
  const csrf = req.headers.get("x-village-csrf");
  let nickname: string | undefined;
  if (doc || csrf) {
    const token = req.cookies.get("village")?.value;
    const server = target(req);
    if (!doc || !csrf || !token || !server || server.local) return unavailable(401);
    // Derive the label only from an authenticated feed, never the browser.
    try {
      const feed = await server.rpc("village_feed", { action: "list", data: {}, doc, csrf, token });
      if (!Array.isArray(feed?.posts) || feed.error || feed.mode === "off") return unavailable(401);
      if (!feed.restricted && !feed.nameLimited && typeof feed.nickname === "string") nickname = feed.nickname;
    } catch {
      return unavailable(503);
    }
  }
  return NextResponse.json(
    {
      // Never expose the observer identity. A separate short-lived card is anonymous by default.
      card: req.headers.has("x-cafe")
        ? await new EncryptJWT({
            nickname: req.headers.get("x-cafe") === "share" ? nickname : undefined,
          })
            .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
            .setAudience("village-cafe-v1")
            .setIssuer(issuer)
            .setJti(randomUUID())
            .setExpirationTime("15m")
            .encrypt(config.secret)
        : undefined,
      apikey: config.apikey,
      badge: await badge(config.secret, "visitor", nickname),
    },
    { headers },
  );
}
