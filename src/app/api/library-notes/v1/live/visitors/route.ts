import { jwtDecrypt } from "jose";
import { issuer } from "@/lib/village-live.mjs";
import { liveConfig } from "../../live-server";
import { headers } from "../../rpc";

// Only opt-in public café cards are readable here. Observer badges have a different audience.
export async function POST(req: Request) {
  const config = liveConfig(req);
  if (
    !config ||
    req.headers.get("origin") !== issuer ||
    req.headers.get("content-type") !== "application/json"
  )
    return new Response(null, { status: 403, headers });
  const size = Number(req.headers.get("content-length"));
  if (!size || size > 65536)
    return new Response(null, { status: 413, headers });
  const list = await req.json().catch(() => null);
  if (!Array.isArray(list) || list.length > 64)
    return new Response(null, { status: 400, headers });
  const cards = await Promise.all(
    list.map(async (token) => {
      if (typeof token !== "string" || token.length > 1024) return null;
      try {
        const { payload } = await jwtDecrypt(token, config.secret, {
          issuer,
          audience: "village-cafe-v1",
          requiredClaims: ["exp", "jti"],
          keyManagementAlgorithms: ["dir"],
          contentEncryptionAlgorithms: ["A256GCM"],
        });
        return {
          id: payload.jti,
          name: payload.nickname,
          expires: payload.exp,
        };
      } catch {
        return null;
      }
    }),
  );
  return Response.json(cards, { headers });
}
