import { createHandler } from "./handler.ts";
import { createHmac } from "node:crypto";

const env = (name: string) => Deno.env.get(name) || "";
const secrets: Record<string, string> = JSON.parse(env("SUPABASE_SECRET_KEYS") || "{}");
const serviceRole = env("SUPABASE_SERVICE_ROLE_KEY");
Deno.serve(
  createHandler({
    url: env("SUPABASE_URL"),
    databaseKey: serviceRole || secrets.default,
    workspaceKeys: [serviceRole, ...Object.values(secrets)]
      .filter((key) => key.length >= 32)
      .map((key) => createHmac("sha256", key).update("daylight-chat:relay:v1").digest("hex")),
    chatKey: env("DAYLIGHT_CHAT_KEY"),
    botToken: env("DAYLIGHT_SLACK_BOT_TOKEN"),
    signingSecret: env("DAYLIGHT_SLACK_SIGNING_SECRET"),
    channel: env("DAYLIGHT_SLACK_CHANNEL"),
    team: env("DAYLIGHT_SLACK_TEAM"),
  }),
);
