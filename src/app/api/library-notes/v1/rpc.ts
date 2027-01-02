import { clientAddress } from "@/lib/client-address";
import "server-only";
import { createHmac } from "node:crypto";
import { getVercelOidcToken } from "@vercel/oidc";
const gateway = "https://wvvtyaxsedpqiscogrwk.supabase.co/functions/v1/village-gateway";
async function workloadIdentity() {
  if (process.env.POKIT_CLOUD_RUN !== "production") return getVercelOidcToken();
  if (!process.env.K_SERVICE) throw Error("missing service identity");
  const endpoint = new URL("http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity");
  endpoint.searchParams.set("audience", gateway);
  const response = await fetch(endpoint, {
    headers: { "Metadata-Flavor": "Google" }, redirect: "error", cache: "no-store",
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) throw Error("identity");
  return response.text();
}
export const headers = { "Cache-Control": "private, no-store" };
export function target(req: Request, operator = false) {
  const local =
    process.env.NODE_ENV === "development" &&
    new URL(req.url).origin === "http://localhost:3107" &&
    req.headers.get("host") === "localhost:3107";
  const origin = local ? "http://localhost:3107" : "https://www.pokitstory.com";
  if (
    (!local &&
      ((process.env.POKIT_CLOUD_RUN ?? process.env.VERCEL_ENV) !== "production" ||
        req.headers.get("host") !== "www.pokitstory.com")) ||
    (req.method === "POST" &&
      ((operator ? (local || req.headers.has("origin")) : req.headers.get("origin") !== origin) ||
        req.headers.get("content-type") !== "application/json"))
  )
    return null;

  type Method = "exchange_village_ticket" | "village_feed" | "village_translate";
  if (!local) {
    return {
      local: false,
      async rpc(name: Method, body: object) {
        const token = await workloadIdentity();
        const response = await fetch(
          gateway,
          {
            method: "POST",
            headers: {
              Authorization: "Bearer " + token,
              ...(process.env.POKIT_CLOUD_RUN ? { "x-pokit-runtime": "cloud-run" } : {}),
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              name,
              body,
              address: clientAddress(req),
            }),
            redirect: "error",
            cache: "no-store",
            signal: AbortSignal.timeout(name === "village_translate" ? 16500 : 8000),
          },
        );
        if (!response.ok) throw Error("rpc");
        return response.json();
      },
    };
  }

  const fixture = process.env.VILLAGE_LOCAL_AUTH !== "supabase";
  const url = fixture
    ? "http://127.0.0.1:3117"
    : process.env.VILLAGE_SUPABASE_URL;
  const key = fixture
    ? "development"
    : process.env.VILLAGE_SUPABASE_PUBLISHABLE_KEY;
  const service = fixture ? "development" : process.env.VILLAGE_SERVICE_KEY;
  if (
    !url ||
    (!fixture && url !== "http://127.0.0.1:56321") ||
    !key ||
    !service
  )
    return null;
  const network = createHmac("sha256", service)
    .update("village-network/127.0.0.1")
    .digest("hex");
  return {
    local,
    async rpc(name: Method, body: object) {
      const r = await fetch(new URL("/rest/v1/rpc/" + name, url), {
        method: "POST",
        headers: {
          apikey: key,
          "x-village-service": service,
          ...(network ? { "x-village-network": network } : {}),
          "Content-Type": "application/json",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(6000),
        body: JSON.stringify(body),
      });
      if (!r.ok) throw Error("rpc");
      return r.json();
    },
  };
}
