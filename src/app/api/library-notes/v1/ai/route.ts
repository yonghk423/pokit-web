import type { NextRequest } from "next/server";
import { isLocale } from "@/i18n/config";
import { headers, target } from "../rpc";
import { authorized, chatStore } from "./guard";
import { bookRequest, candidates, charge, consume, payload } from "./model";
export const maxDuration = 60;
const fail = (status: number) =>
  Response.json(
    { error: status === 429 ? "limit" : "unavailable" },
    { status, headers },
  );
export async function POST(req: NextRequest) {
  const server = target(req);
  const token = req.cookies.get("village")?.value;
  const pass = req.cookies.get("village-app-chat")?.value;
  const doc = req.headers.get("x-village-view"),
    csrf = req.headers.get("x-village-csrf");
  if (
    !server ||
    server.local ||
    !token ||
    !doc ||
    !csrf ||
    !pass ||
    !authorized(token, pass)
  )
    return fail(401);
  const size = Number(req.headers.get("content-length"));
  if (!size || size > 4096) return fail(413);
  const input = await req.json().catch(() => null);
  const { action, text = "", locale } = input ?? {};
  if (
    !isLocale(locale) ||
    typeof text !== "string" ||
    text.length > 500 ||
    !["read", "preference", "clear", "chat"].includes(action)
  )
    return fail(400);
  const store = chatStore(token, doc, csrf);
  try {
    if (action !== "chat") {
      if (action === "preference" && text.length > 200) return fail(400);
      const state = await store(action, { text });
      if (!state) return fail(401);
      return Response.json(
        { history: state.history, preference: state.preference },
        { headers },
      );
    }
    const key = process.env.VILLAGE_AI_KEY || process.env.WORKSPACE_OPENAI_KEY;
    if (!key || !text.trim()) return fail(503);
    const recommend = bookRequest(text);
    const model = recommend ? "gpt-5.4-mini" : "gpt-5.4-nano";
    const state = await store("reserve", { model });
    if (!state) return fail(401);
    if (state.error) return fail(state.error === "limit" ? 429 : 503);
    const { reservation, generation } = state;
    const books = recommend ? await candidates(locale) : [];
    if (recommend && !books.length) {
      await store("finish", { reservation, generation, micro: 0 });
      return fail(503);
    }
    const abort = new AbortController();
    const signal = AbortSignal.any([
      req.signal,
      abort.signal,
      AbortSignal.timeout(30000),
    ]);
    const finishFailed = () =>
      store("finish", { reservation, generation, micro: 25000 }).catch(
        () => {},
      );
    const result = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(
        payload(model, locale, text, state.history, state.preference, books),
      ),
      signal,
      cache: "no-store",
      redirect: "error",
    }).catch(async (error) => {
      await finishFailed();
      throw error;
    });
    if (!result.ok || !result.body) {
      await store("finish", {
        reservation,
        generation,
        micro: result.status >= 500 ? 25000 : 0,
      });
      return fail(502);
    }
    const body = result.body;
    return new Response(
      new ReadableStream({
        async start(controller) {
          const send = (event: object) =>
            controller.enqueue(
              new TextEncoder().encode(JSON.stringify(event) + "\n"),
            );
          try {
            const { answer, entry, usage } = await consume(
              body,
              books,
              (delta) => send({ delta }),
            );
            const saved = await store("finish", {
              reservation,
              generation,
              micro: charge(model, usage),
              item: { question: text, answer, entry },
            });
            if (!saved?.ok) throw Error("store");
            send({ done: true, entry });
          } catch {
            await finishFailed();
            if (!signal.aborted) send({ error: true });
          } finally {
            if (!abort.signal.aborted) controller.close();
          }
        },
        cancel() {
          abort.abort();
        },
      }),
      {
        headers: {
          ...headers,
          "Content-Type": "application/x-ndjson; charset=utf-8",
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
  } catch {
    return fail(503);
  }
}
