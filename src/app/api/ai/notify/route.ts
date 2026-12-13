import { timingSafeEqual } from "node:crypto";
import { deliverNotification } from "@/lib/ai/store";

// Outbound poll from n8n. Never accept Slack content or a destination from a client.
export async function POST(req: Request) {
  const secret = process.env.WORKSPACE_RETRY_TOKEN;
  const expected = Buffer.from("Bearer " + secret);
  const actual = Buffer.from(req.headers.get("authorization") ?? "");
  if (
    !secret ||
    secret.length < 24 ||
    expected.length !== actual.length ||
    !timingSafeEqual(expected, actual)
  ) {
    return new Response(null, { status: 401 });
  }
  try {
    return Response.json({ delivered: await deliverNotification() });
  } catch {
    return new Response(null, { status: 502 });
  }
}
