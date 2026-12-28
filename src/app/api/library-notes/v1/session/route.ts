import { appPass } from "../ai/guard";
import { NextResponse } from "next/server";
import { exchange } from "../exchange";
import { headers, target } from "../rpc";

export async function POST(req: Request) {
  const server = target(req);
  if (server) {
    const input = await req.json().catch(() => null);
    if (input) {
      const response = await exchange(server, input.viewId, input.code);
      const token = response.cookies.get("village")?.value;
      if (response.ok && token && !server.local) {
        response.cookies.set("village-app-chat", appPass(token), {
          httpOnly: true,
          secure: true,
          sameSite: "strict",
          path: "/api/library-notes/v1/ai",
          maxAge: 1800,
        });
      }
      return response;
    }
  }
  return NextResponse.json({ error: "unavailable" }, { status: 403, headers });
}
