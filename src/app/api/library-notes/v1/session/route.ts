import { randomBytes, createHash } from "node:crypto";
import { NextResponse } from "next/server";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
import { headers, target } from "../rpc";
export async function POST(req: Request) {
  const deny = () =>
    NextResponse.json({ error: "unavailable" }, { status: 403, headers });
  const server = target(req);
  if (!server) return deny();
  try {
    const { viewId, code } = await req.json();
    if (
      typeof code !== "string" ||
      !/^([a-f0-9-]{36}){2}$/.test(code) ||
      typeof viewId !== "string" ||
      !/^[a-f0-9-]{36}$/.test(viewId)
    )
      return deny();
    const session = randomBytes(32).toString("hex"),
      csrf = randomBytes(32).toString("hex");
    if (
      (await server.rpc("exchange_village_ticket", {
        ticket: code,
        doc: viewId,
        session_hash: sha(session),
        csrf_hash: sha(csrf),
      })) !== true
    )
      return deny();
    const feed = await server.rpc("village_feed", {
      action: "list",
      data: {},
      doc: viewId,
      token: session,
      csrf,
    });
    if (feed?.error === "maintenance")
      return NextResponse.json(
        { error: "maintenance", mode: "off" },
        { status: 503, headers },
      );
    if (!feed?.posts) return deny();
    const response = NextResponse.json({ csrf, ...feed }, { headers });
    response.cookies.set("village", session, {
      httpOnly: true,
      sameSite: "strict",
      secure: !server.local,
      path: "/api/library-notes/v1",
      maxAge: 1800,
    });
    return response;
  } catch {
    return deny();
  }
}
