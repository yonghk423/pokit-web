import { NextResponse } from "next/server";
import { exchange } from "../exchange";
import { headers, target } from "../rpc";

export async function POST(req: Request) {
  const server = target(req);
  if (server) {
    const input = await req.json().catch(() => null);
    if (input) return exchange(server, input.viewId, input.code);
  }
  return NextResponse.json({ error: "unavailable" }, { status: 403, headers });
}
