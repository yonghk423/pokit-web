import { metricsHandler } from "./handler.ts";

Deno.serve(
  metricsHandler({
    database: Deno.env.get("SUPABASE_URL") || "",
    key:
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
      JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default,
    tokenHash: Deno.env.get("POKIT_WEB_TOKEN_SHA256") || "",
  }),
);
