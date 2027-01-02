import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { EncryptJWT, jwtDecrypt } from "jose";
import type { Session } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { headers } from "../rpc";
import { browser, path, supported, verifierCookie } from "./browser";

const host = "www.pokitstory.com";
const issuer = "https://" + host;
const local = "http://localhost:3000";
const pending = "village-operator-flow";
export const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");

export function operatorSettings(req: Request) {
  const principal = process.env.VILLAGE_OPERATOR_ACCOUNT?.trim().toLowerCase();
  const seal = process.env.VILLAGE_OPERATOR_SEAL_KEY;
  const link = process.env.VILLAGE_OPERATOR_LINK_KEY;
  if (
    process.env.NODE_ENV !== "production" ||
    (process.env.POKIT_CLOUD_RUN ?? process.env.VERCEL_ENV) !== "production" ||
    req.headers.get("host") !== host ||
    !principal ||
    !seal ||
    !link ||
    link === seal ||
    !/^[a-f0-9]{64}$/.test(seal) ||
    !/^[a-f0-9]{64}$/.test(link)
  )
    return;
  return {
    principal,
    seal: Buffer.from(seal, "hex"),
    link: Buffer.from(link, "hex"),
  };
}
type Settings = NonNullable<ReturnType<typeof operatorSettings>>;

export function isOperator(session: Session | null, principal: string) {
  if (!supported(session)) return false;
  const user = session.user;
  if (principal === user.id.toLowerCase()) return true;
  return (
    !!user.email_confirmed_at &&
    !!user.email &&
    user.email.toLowerCase() === principal
  );
}

export function sealGrant(
  settings: Settings,
  kind: "flow" | "ticket" | "session",
  claims: Record<string, string>,
) {
  return new EncryptJWT({ ...claims, account: hash(settings.principal) })
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setIssuer(issuer)
    .setAudience("village-operator-" + kind)
    .setIssuedAt()
    .setExpirationTime(
      kind === "flow" ? "10m" : kind === "ticket" ? "55s" : "30m",
    )
    .encrypt(settings.seal);
}
export async function openGrant(
  settings: Settings,
  kind: "flow" | "ticket" | "session",
  value: string,
) {
  if (!value || value.length > 2048) throw Error("grant");
  const { payload } = await jwtDecrypt(value, settings.seal, {
    issuer,
    audience: "village-operator-" + kind,
    requiredClaims: ["exp", "iat"],
    keyManagementAlgorithms: ["dir"],
    contentEncryptionAlgorithms: ["A256GCM"],
  });
  if (payload.account !== hash(settings.principal)) throw Error("operator");
  return payload;
}
export const flowOptions = {
  httpOnly: true,
  secure: true,
  sameSite: "lax" as const,
  path,
};
export const flowCookie = pending;

export async function finishOperator(req: NextRequest) {
  const settings = operatorSettings(req);
  const flow = req.cookies.get(pending)?.value;
  const pkce = req.cookies.get(verifierCookie)?.value;
  if (!settings || !flow || !pkce) return;
  const proof = await openGrant(settings, "flow", flow).catch(() => null);
  // Require the same browser that started this operator flow.
  if (
    !proof ||
    proof.verifier !== hash(pkce) ||
    typeof proof.challenge !== "string"
  )
    return;
  const auth = browser(req);
  function finish(ticket?: string, denied = false) {
    const url = new URL(path + "/callback", local);
    if (ticket) url.searchParams.set("grant", ticket);
    else
      url.searchParams.set("error", denied ? "operator-only" : "login-failed");
    const res = NextResponse.redirect(url, {
      status: 303,
      headers: { ...headers, "Referrer-Policy": "no-referrer" },
    });
    res.cookies.set(pending, "", { ...flowOptions, maxAge: 0 });
    return auth.saveVerifier(res, false);
  }
  try {
    const code = req.nextUrl.searchParams.get("code");
    if (!code || code.length > 1024 || req.nextUrl.searchParams.has("error"))
      return finish();
    const { data, error } = await auth.client.auth.exchangeCodeForSession(code);
    if (error || !supported(data.session)) return finish();
    if (!isOperator(data.session, settings.principal)) {
      await auth.client.auth.signOut({ scope: "local" });
      return finish(undefined, true);
    }
    const doc = randomUUID();
    const ticket = await auth.client.rpc("issue_village_ticket", {
      document_id: doc,
    });
    if (
      ticket.error ||
      typeof ticket.data !== "string" ||
      ticket.data === "guest"
    )
      return finish();
    // Only a single-use Village ticket leaves this server, never OAuth tokens.
    return finish(
      await sealGrant(settings, "ticket", {
        code: ticket.data,
        doc,
        challenge: proof.challenge,
      }),
    );
  } catch {
    return finish();
  }
}
