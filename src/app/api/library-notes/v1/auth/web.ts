import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { headers, target } from "../rpc";
import { browser, path, supported, verifierCookie } from "./browser";
import { hash } from "./operator-access";

const flowCookie = "village-web-flow";
const flowOptions = { path, httpOnly: true, sameSite: "lax" } as const;

// The login destination is always Village. Only restore the selected catalogue edition.
function destination(search: string) {
  const params = new URLSearchParams(search);
  if (params.get("room") !== "cafe") return "/app/village";
  const store = params.get("store") ?? "";
  const book = params.get("book") ?? "";
  const page = params.get("page") ?? "";
  let url = "/app/village?room=cafe";
  if (/^(kr|us|jp|tw)$/.test(store) && /^[1-9]\d{0,11}$/.test(book)) {
    url += "&store=" + store + "&book=" + book;
    if (/^[1-9]\d{0,5}$/.test(page)) url += "&page=" + page;
  }
  return url;
}

export function rememberPage(
  res: NextResponse,
  search: unknown,
  local: boolean,
) {
  const verifier = res.cookies.get(verifierCookie)!.value;
  const page = destination(typeof search === "string" ? search : "");
  res.cookies.set(flowCookie, hash(verifier) + page, {
    ...flowOptions,
    secure: !local,
    maxAge: 600,
  });
  return res;
}

export async function finishWeb(req: NextRequest) {
  const server = target(req);
  const verifier = req.cookies.get(verifierCookie)?.value;
  const flow = req.cookies.get(flowCookie)?.value;
  // The PKCE callback also serves the paired localhost operator flow.
  if (!server || !verifier || !flow || flow.slice(0, 64) !== hash(verifier))
    return;
  const auth = browser(req, server.local);
  const url = new URL(destination(flow.split("?")[1] ?? ""), auth.origin);
  function finish(ok = false) {
    if (!ok) url.hash = "login-failed";
    const res = NextResponse.redirect(url, {
      status: 303,
      headers: { ...headers, "Referrer-Policy": "no-referrer" },
    });
    res.cookies.set(flowCookie, "", {
      ...flowOptions,
      secure: !server?.local,
      maxAge: 0,
    });
    return auth.saveVerifier(res, false);
  }
  try {
    const code = req.nextUrl.searchParams.get("code");
    if (!code || code.length > 1024 || req.nextUrl.searchParams.has("error"))
      return finish();
    const { data, error } = await auth.client.auth.exchangeCodeForSession(code);
    if (error || !supported(data.session)) return finish();
    return auth.save(finish(true), data.session);
  } catch {
    return finish();
  }
}
