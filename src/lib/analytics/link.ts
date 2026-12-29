import { createHash, timingSafeEqual } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { NextRequest, NextResponse } from "next/server";

const origin = "https://www.pokitstory.com";
const cookie = "__Secure-pokit-analytics";
const lifetime = 180 * 86400;
const audience = "pokit-analytics";
const options = {
  secure: true,
  httpOnly: true,
  sameSite: "strict" as const,
  path: "/api/analytics",
};

// The fragment never travels in the page URL. Exchange it once for an
// cookie scoped to the dashboard and its admin API.
// Rotating the link invalidates every issued session.
export async function linkAccess(req: NextRequest) {
  const digest = process.env.ANALYTICS_LINK_HASH;
  if (
    !digest ||
    !/^[a-f0-9]{64}$/.test(digest) ||
    req.headers.get("origin") !== origin ||
    req.headers.get("host") !== "www.pokitstory.com" ||
    (req.headers.has("sec-fetch-site") &&
      req.headers.get("sec-fetch-site") !== "same-origin")
  )
    return;
  const key = Buffer.from(digest, "hex");
  const authorization = req.headers.get("authorization");
  if (authorization) {
    const proof = /^Bearer ([\w-]{43})$/.exec(authorization)?.[1];
    if (
      !proof ||
      !timingSafeEqual(createHash("sha256").update(proof).digest(), key)
    )
      return;
    return { key, issue: true };
  }
  const token = req.cookies?.get(cookie)?.value;
  if (!token || token.length > 1024) return;
  try {
    await jwtVerify(token, key, {
      algorithms: ["HS256"],
      issuer: origin,
      audience,
      requiredClaims: ["exp", "iat"],
      maxTokenAge: lifetime,
    });
    return { key, issue: false };
  } catch {
    return;
  }
}

export async function rememberLink(
  response: Response,
  key: Buffer,
  lock = false,
) {
  const res = new NextResponse(response.body, {
    status: response.status,
    headers: response.headers,
  });
  const value = lock
    ? ""
    : await new SignJWT({})
        .setProtectedHeader({ alg: "HS256" })
        .setIssuer(origin)
        .setAudience(audience)
        .setIssuedAt()
        .setExpirationTime(lifetime + "s")
        .sign(key);
  res.cookies.set(cookie, value, { ...options, maxAge: lock ? 0 : lifetime });
  return res;
}
