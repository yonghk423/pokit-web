import "server-only";
import { createClient, type Session } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";

export const providers = ["google", "apple"] as const;
export const path = "/api/library-notes/v1/auth";
const ttl = 60 * 60 * 24 * 30;
const access = "village-access";
const refresh = "village-refresh";
export const verifierCookie = "village-pkce";
export const marker = "village-login";

export function browser(req: NextRequest, local = false) {
  const origin = local ? "http://localhost:3107" : "https://www.pokitstory.com";
  const project = local
    ? "http://127.0.0.1:56321"
    : "https://wvvtyaxsedpqiscogrwk.supabase.co";
  const key = process.env.VILLAGE_SUPABASE_PUBLISHABLE_KEY ?? "";
  if (!key.startsWith("sb_publishable_")) throw Error("configuration");

  // Request-local only. The SDK must never persist the user or provider tokens.
  const store = new Map<string, string>();
  const storageKey = "village-browser";
  const verifier = storageKey + "-code-verifier";
  const prior = req.cookies.get(verifierCookie)?.value;
  if (prior) store.set(verifier, prior);
  const client = createClient(project, key, {
    auth: {
      flowType: "pkce",
      detectSessionInUrl: false,
      persistSession: true,
      autoRefreshToken: false,
      storageKey,
      storage: {
        getItem: (k) => store.get(k) ?? null,
        setItem: (k, v) => {
          store.set(k, v);
        },
        removeItem: (k) => {
          store.delete(k);
        },
      },
    },
    global: {
      fetch: (url, init) =>
        fetch(url, {
          ...init,
          cache: "no-store",
          redirect: "error",
          signal: AbortSignal.timeout(8000),
        }),
    },
  });
  const options = {
    path,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: !local,
  };
  function save(
    res: NextResponse,
    session: Session | null,
    generation = randomUUID() as string,
  ) {
    const maxAge = session ? ttl : 0;
    res.cookies.set(access, session?.access_token ?? "", {
      ...options,
      maxAge,
    });
    res.cookies.set(refresh, session?.refresh_token ?? "", {
      ...options,
      maxAge,
    });
    // This readable hint avoids an auth request on guest visits. It confers no rights.
    res.cookies.set(marker, session ? generation : "", {
      ...options,
      path: "/",
      httpOnly: false,
      maxAge,
    });
    if (!session)
      res.cookies.set("village", "", {
        ...options,
        path: "/api/library-notes/v1",
        maxAge: 0,
      });
    return res;
  }
  function saveVerifier(res: NextResponse, start: boolean) {
    const value = store.get(verifier);
    if (start && !value) throw Error("pkce");
    res.cookies.set(verifierCookie, start ? value! : "", {
      ...options,
      maxAge: start ? 600 : 0,
    });
    return res;
  }
  async function restore() {
    const access_token = req.cookies.get(access)?.value;
    const refresh_token = req.cookies.get(refresh)?.value;
    if (!access_token || !refresh_token) return null;
    const { data, error } = await client.auth.setSession({
      access_token,
      refresh_token,
    });
    if (
      error &&
      (error.status === undefined ||
        error.status >= 500 ||
        error.status === 429)
    )
      throw Error("retry");
    return data.session;
  }
  async function enabled() {
    const response = await fetch(project + "/auth/v1/settings", {
      headers: { apikey: key },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw Error("settings");
    const { external } = await response.json();
    return providers.filter((provider) => external?.[provider] === true);
  }
  async function authorize(provider: (typeof providers)[number]) {
    if (!(await enabled()).includes(provider)) throw Error("provider");
    const { data, error } = await client.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: origin + path + "/callback",
        skipBrowserRedirect: true,
        ...(provider === "google"
          ? { queryParams: { prompt: "select_account" } }
          : {}),
      },
    });
    if (error || !data.url) throw Error("provider");
    const url = new URL(data.url);
    if (
      url.origin !== project ||
      url.pathname !== "/auth/v1/authorize" ||
      url.searchParams.get("code_challenge_method") !== "s256"
    )
      throw Error("provider");
    return url;
  }
  return { origin, client, save, saveVerifier, restore, enabled, authorize };
}

export function supported(session: Session | null): session is Session {
  return (
    session?.user.is_anonymous === false &&
    !!session.user.identities?.some((identity) =>
      providers.some((p) => identity.provider === p),
    )
  );
}
