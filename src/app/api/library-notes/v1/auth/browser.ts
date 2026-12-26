import "server-only";
import { createClient, type Session } from "@supabase/supabase-js";
import type { NextRequest, NextResponse } from "next/server";

export const providers = ["google", "apple"] as const;
export const path = "/api/library-notes/v1/auth";
export const verifierCookie = "village-pkce";

export function browser(req: NextRequest) {
  const origin = "https://www.pokitstory.com";
  const project = "https://wvvtyaxsedpqiscogrwk.supabase.co";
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
    secure: true,
  };
  function saveVerifier(res: NextResponse, start: boolean) {
    const value = store.get(verifier);
    if (start && !value) throw Error("pkce");
    res.cookies.set(verifierCookie, start ? value! : "", {
      ...options,
      maxAge: start ? 600 : 0,
    });
    return res;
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
  return { origin, client, saveVerifier, enabled };
}

export function supported(session: Session | null): session is Session {
  return (
    session?.user.is_anonymous === false &&
    !!session.user.identities?.some((identity) =>
      providers.some((p) => identity.provider === p),
    )
  );
}
