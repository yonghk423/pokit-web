import { translatePost } from "../../translation";
import { jwtVerify } from "jose";
import { NextRequest, NextResponse } from "next/server";
import { headers, target } from "../../rpc";
import { exchange } from "../../exchange";
import { feed } from "../../feed";
import { browser, providers, path, verifierCookie } from "../browser";
import {
  flowCookie,
  flowOptions,
  hash,
  openGrant,
  operatorSettings,
  sealGrant,
} from "../operator-access";

const fail = (status = 403) =>
  NextResponse.json({ error: "unavailable" }, { status, headers });
const issuer = "http://localhost:3000";

async function verify(value: string, key: Uint8Array, audience: string) {
  if (!value || value.length > 1500) throw Error("proof");
  return (
    await jwtVerify(value, key, {
      algorithms: ["HS256"],
      issuer,
      audience,
      requiredClaims: ["iat", "exp"],
      maxTokenAge: "90s",
    })
  ).payload;
}

// The callback is fixed. Only a paired development server can start a handoff.
export async function GET(req: NextRequest) {
  const settings = operatorSettings(req);
  if (!settings) return fail();
  try {
    const proof = await verify(
      req.nextUrl.searchParams.get("start") ?? "",
      settings.link,
      "village-start",
    );
    const provider = providers.find((item) => item === proof.provider);
    if (
      !provider ||
      typeof proof.challenge !== "string" ||
      !/^[a-f0-9]{64}$/.test(proof.challenge)
    )
      return fail();
    const auth = browser(req);
    if (!(await auth.enabled()).includes(provider)) return fail(503);
    const { data, error } = await auth.client.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: auth.origin + path + "/callback",
        skipBrowserRedirect: true,
        ...(provider === "google"
          ? { queryParams: { prompt: "select_account" } }
          : {}),
      },
    });
    if (error || !data.url) return fail(503);
    const url = new URL(data.url);
    if (
      url.origin !== "https://wvvtyaxsedpqiscogrwk.supabase.co" ||
      url.searchParams.get("code_challenge_method") !== "s256"
    )
      return fail(503);
    const res = auth.saveVerifier(
      NextResponse.redirect(url, {
        status: 303,
        headers: { ...headers, "Referrer-Policy": "no-referrer" },
      }),
      true,
    );
    const pkce = res.cookies.get(verifierCookie)?.value;
    if (!pkce) return fail(503);
    const flow = await sealGrant(settings, "flow", {
      challenge: proof.challenge,
      verifier: hash(pkce),
    });
    res.cookies.set(flowCookie, flow, { ...flowOptions, maxAge: 600 });
    return res;
  } catch {
    return fail();
  }
}

// The pairing key cannot mint an operator session. A separate production-only
// key seals the verified user's ticket and the resulting 30-minute session.
export async function POST(req: NextRequest) {
  const settings = operatorSettings(req);
  const server = target(req, true);
  if (
    !settings ||
    !server ||
    server.local ||
    Number(req.headers.get("content-length")) > 16000
  )
    return fail();
  try {
    const grant = req.headers.get("x-operator-grant") ?? "";
    const mode = req.headers.get("x-operator-operation");
    const proof = await verify(
      req.headers.get("x-operator-proof") ?? "",
      settings.link,
      "village-request",
    );
    const raw = await req.clone().text();
    if (
      raw.length > 16000 ||
      proof.operation !== mode ||
      proof.grant !== hash(grant) ||
      proof.body !== hash(raw)
    )
      return fail();
    if (mode === "exchange") {
      const { code, doc, challenge } = await openGrant(
        settings,
        "ticket",
        grant,
      );
      const { nonce } = JSON.parse(raw);
      if (
        typeof nonce !== "string" ||
        hash(nonce) !== challenge ||
        typeof doc !== "string" ||
        typeof code !== "string"
      )
        return fail();
      const result = await exchange(server, doc, code);
      const token = result.cookies.get("village")?.value;
      if (!result.ok || !token) return fail();
      const { csrf } = await result.json();
      const session = await sealGrant(settings, "session", {
        doc,
        token,
        csrf,
      });
      return NextResponse.json({ session }, { headers });
    }
    const { token, doc, csrf } = await openGrant(settings, "session", grant);
    if (
      typeof token !== "string" ||
      typeof doc !== "string" ||
      typeof csrf !== "string"
    )
      return fail();
    if (mode === "session") {
      const data = await server.rpc("village_feed", {
        action: "list",
        data: {},
        token,
        doc,
        csrf,
      });
      if (!data?.posts) return fail(401);
      return NextResponse.json({ ...data, csrf }, { headers });
    }
    if (mode === "translate") return translatePost(req, true);
    if (mode !== "posts" || req.headers.get("x-village-csrf") !== csrf)
      return fail();
    // No account erasure, user impersonation or elevated moderation actions.
    const { action } = JSON.parse(raw);
    if (action === "activity") return fail();
    return feed(req, { token, doc, csrf });
  } catch {
    return fail(401);
  }
}
