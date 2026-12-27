import { NextRequest, NextResponse } from "next/server";
import { headers, target } from "../rpc";
import { exchange } from "../exchange";
import { browser, marker, providers, supported } from "./browser";
import { rememberPage } from "./web";

const fail = (status: number) =>
  NextResponse.json({ error: "unavailable" }, { status, headers });
export async function POST(req: NextRequest) {
  const server = target(req);
  if (!server || Number(req.headers.get("content-length")) > 2048)
    return fail(403);
  try {
    const input = await req.json();
    const auth = browser(req, server.local);
    if (input?.action === "providers")
      return NextResponse.json(
        { providers: await auth.enabled() },
        { headers },
      );
    if (input?.action === "login") {
      const provider = providers.find((p) => p === input.provider);
      if (!provider) return fail(400);
      const url = await auth.authorize(provider);
      const res = auth.saveVerifier(
        NextResponse.json({ url: url.href }, { headers }),
        true,
      );
      return rememberPage(res, input.search, server.local);
    }
    const generation = req.cookies.get(marker)?.value;
    if (!generation || generation !== input?.generation) return fail(401);
    if (input.action === "logout") {
      const session = await auth.restore();
      if (session && (await auth.client.auth.signOut({ scope: "local" })).error)
        return fail(503);
      return auth.saveVerifier(
        auth.save(NextResponse.json({ ok: true }, { headers }), null),
        false,
      );
    }
    if (
      input.action !== "session" ||
      typeof input.viewId !== "string" ||
      !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(input.viewId)
    )
      return fail(400);
    const session = await auth.restore();
    if (!supported(session)) return auth.save(fail(401), null);
    const { data, error } = await auth.client.rpc("issue_village_ticket", {
      document_id: input.viewId,
    });
    if (error || typeof data !== "string" || data === "guest")
      return auth.save(fail(403), session, generation);
    return auth.save(
      await exchange(server, input.viewId, data),
      session,
      generation,
    );
  } catch {
    return fail(503);
  }
}
