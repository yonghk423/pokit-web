import type { NextRequest } from "next/server";
import { isLocale } from "@/i18n/config";
import { headers, target } from "../rpc";
import { authorized, chatStore } from "./guard";
import {
  bookRequest,
  candidates,
  charge,
  consume,
  isGreeting,
  payload,
  tokenCost,
} from "./model";
import { ChatMetrics } from "./metrics";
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
  const metrics = new ChatMetrics();
  const store = metrics.measure(chatStore(token, doc, csrf));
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
    const greeting =
      !recommend &&
      process.env.VILLAGE_NANA_MINI_ONLY !== "1" &&
      isGreeting(text, locale);
    const state = await store("reserve", { model: "gpt-5.4-mini", greeting });
    if (!state || state.error) {
      metrics.report(state?.error === "limit" ? "limited" : "blocked");
      return fail(!state ? 401 : state.error === "limit" ? 429 : 503);
    }
    const { reservation, generation } = state;
    // An older RPC returns no selected model and reserves Mini.
    const model =
      greeting && state.model === "gpt-5.4-nano"
        ? "gpt-5.4-nano"
        : "gpt-5.4-mini";
    const books = recommend ? await candidates(locale) : [];
    if (recommend && !books.length) {
      await store("finish", { reservation, generation, micro: 0 });
      metrics.report("error");
      return fail(503);
    }
    const abort = new AbortController();
    const signal = AbortSignal.any([
      req.signal,
      abort.signal,
      AbortSignal.timeout(30000),
    ]);
    const finishFailed = () => {
      metrics.end();
      return store("finish", {
        reservation,
        generation,
        micro: Math.ceil(metrics.usage?.estimated_micro_usd ?? 25000),
      }).catch(() => {});
    };
    let bodyData: string;
    try {
      bodyData = JSON.stringify(
        payload(model, locale, text, state.history, state.preference, books),
      );
    } catch {
      await store("finish", { reservation, generation, micro: 0 });
      metrics.report("error");
      return fail(503);
    }
    metrics.begin(model);
    const result = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
      },
      body: bodyData,
      signal,
      cache: "no-store",
      redirect: "error",
    }).catch(async (error) => {
      await finishFailed();
      throw error;
    });
    if (!result.ok || !result.body) {
      metrics.end();
      await store("finish", {
        reservation,
        generation,
        micro: result.status >= 500 ? 25000 : 0,
      });
      metrics.report("error");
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
              (delta) => {
                metrics.firstText();
                send({ delta });
              },
              model === "gpt-5.4-nano" ? locale : undefined,
              () => metrics.firstToken(),
            );
            metrics.end();
            metrics.usage = tokenCost(model, usage);
            const saved = await store("finish", {
              reservation,
              generation,
              micro: charge(model, usage),
              item: { question: text, answer, entry },
            });
            if (!saved?.ok) throw Error("store");
            send({ done: true, entry });
            metrics.report("ok");
          } catch {
            await finishFailed();
            metrics.report(
              abort.signal.aborted || req.signal.aborted
                ? "cancelled"
                : "error",
            );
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
    if (action === "chat")
      metrics.report(req.signal.aborted ? "cancelled" : "error");
    return fail(503);
  }
}
