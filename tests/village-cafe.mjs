// node --import tsx --test tests/village-cafe.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const root = "../src/app/api/library-notes/v1/";
const rpc = require.resolve(root + "rpc.ts");
const origin = "https://www.pokitstory.com";
const feed = { posts: [], nickname: "바람", mode: "on" };
const rpcCalls = [];
require.cache[rpc] = {
  id: rpc,
  loaded: true,
  exports: {
    headers: { "Cache-Control": "private, no-store" },
    target: () => ({
      local: false,
      rpc: async (name) => {
        rpcCalls.push(name);
        return name === "exchange_village_ticket" ? true : feed;
      },
    }),
  },
};
Object.assign(process.env, {
  NODE_ENV: "production",
  VERCEL_ENV: "production",
  VILLAGE_OBSERVER_KEY: randomBytes(32).toString("hex"),
  VILLAGE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
  VILLAGE_AI_KEY: "mock-ai",
});
const { NextRequest } = require("next/server");
const { POST: session } = require(root + "session/route.ts");
const { POST: live } = require(root + "live/route.ts");
const { POST: visitors } = require(root + "live/visitors/route.ts");
const { POST: messages } = require(root + "live/messages/route.ts");
const { POST: chat } = require(root + "ai/route.ts");
const { exchange } = require(root + "exchange.ts");
const { authorized } = require(root + "ai/guard.ts");
const {
  bookRequest,
  payload,
  charge,
  consume,
  isGreeting,
  tokenCost,
} = require(root + "ai/model.ts");

test("only explicit greetings in the reader's language are eligible for Nano", () => {
  for (const [locale, greeting, question] of [
    ["ko", "안녕하세요!", "안녕, 지난번 그 책은 어땠어?"],
    ["en", " Hello! ", "Hi, suggest a story"],
    ["ja", "こんにちは！", "こんにちは。おすすめは？"],
    ["zh-TW", "你好。", "你好，推薦一本書"],
  ]) {
    assert.equal(isGreeting(greeting, locale), true);
    assert.equal(isGreeting(question, locale), false);
  }
  for (const text of [
    "왜?",
    "안녕하세요?",
    "힘들어요",
    "응",
    "Hello",
    "그다음",
    "고마워",
    "책 추천",
  ])
    assert.equal(isGreeting(text, "ko"), false);
  assert.equal(
    charge("gpt-5.4-mini", {
      prompt_tokens: 1000,
      completion_tokens: 100,
      prompt_tokens_details: { cached_tokens: 800 },
    }),
    660,
  );
  assert.equal(
    tokenCost("gpt-5.4-nano", { prompt_tokens: -1, completion_tokens: 5 }),
    null,
  );
});
function post(path, input, extra = {}) {
  const body = JSON.stringify(input);
  return new NextRequest(origin + "/api/library-notes/v1/" + path, {
    method: "POST",
    body,
    headers: {
      origin,
      host: "www.pokitstory.com",
      "content-type": "application/json",
      "content-length": String(Buffer.byteLength(body)),
      ...extra,
    },
  });
}
const viewId = randomUUID();
const auth = {
  "x-village-view": viewId,
  "x-village-csrf": "csrf",
  cookie: "village=web",
};

test("public chat authenticates writes, rejects identity fields and never calls the AI", async (t) => {
  const input = {
    action: "send",
    request: randomUUID(),
    text: "  반가워요 👋  ",
    share: false,
    pose: 2,
  };
  const send = (payload, extra = auth) =>
    messages(post("live/messages", payload, extra));
  const calls = [];
  let reply = { messages: [] };
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.ok(url.endsWith("/rpc/village_cafe_messages"));
    calls.push(JSON.parse(opts.body));
    return Response.json(reply);
  });
  assert.equal((await send(input, {})).status, 401);
  assert.equal(
    (await send(input, { ...auth, origin: "https://example.org" })).status,
    403,
  );
  for (const extra of [
    { name: "다른 사람" },
    { text: " " },
    { text: "a".repeat(301) },
    { pose: 36 },
    { pose: -1 },
    { pose: 2.5 },
    { share: "false" },
    { request: null },
  ]) {
    assert.equal((await send({ ...input, ...extra })).status, 400);
  }
  assert.equal(calls.length, 0);
  const read = await send({ action: "list" }, {});
  assert.equal(read.headers.get("cache-control"), "private, no-store");
  assert.equal(calls[0].session_hash, null);
  assert.equal((await send(input)).status, 200);
  assert.equal(calls[1].data.text, "반가워요 👋");
  assert.equal(calls[1].document, viewId);
  assert.equal(calls[1].session_hash.length, 64);
  assert.equal(calls[1].csrf_hash.length, 64);
  reply = { messages: [{ pose: 35 }] };
  const newest = { ...input, pose: 35 };
  const current = await send(newest, { ...auth, "x-cafe-cast": "2" });
  assert.equal(current.status, 200);
  assert.equal(calls.at(-1).data.pose, 35);
  assert.equal((await current.json()).messages[0].pose, 35);
  assert.equal(
    (await (await send({ action: "list" }, {})).json()).messages[0].pose,
    0,
  );
  reply = { error: "slow" };
  assert.equal((await send(input)).status, 429);
  reply = { error: "disabled" };
  assert.equal((await send(input)).status, 403);
  reply = null;
  assert.equal((await send(input)).status, 401);
});

test("anonymous by default, opt-in verified name, no observer badge disclosure", async () => {
  const get = async (option) =>
    (await live(post("live", {}, { ...auth, "x-cafe": option }))).json();
  const a = await get("anonymous"),
    b = await get("share");
  assert.ok(a.card && a.card !== b.card);
  const list = await (
    await visitors(post("live/visitors", [a.card, b.card, b.badge, "invalid"]))
  ).json();
  assert.equal(list[0].name, undefined);
  assert.equal(list[1].name, feed.nickname);
  assert.deepEqual(list.slice(2), [null, null]);
  assert.equal(
    (await visitors(post("live/visitors", Array(65).fill(a.card)))).status,
    400,
  );
});
test("only ticket exchange issues the session-bound chat cookie. Rejected requests never reach OpenAI", async (t) => {
  const { target } = require(root + "rpc.ts");
  const code = randomUUID() + randomUUID();
  const web = await exchange(target(), viewId, code);
  assert.equal(web.cookies.has("village-app-chat"), false);
  const app = await session(post("session", { viewId, code }));
  const token = app.cookies.get("village").value;
  const pass = app.cookies.get("village-app-chat");
  assert.ok(pass.secure && pass.httpOnly && pass.path.endsWith("/ai"));
  assert.ok(authorized(token, pass.value));
  assert.ok(!authorized("wrong", pass.value));
  const input = { action: "chat", locale: "ko", text: "안녕" };
  const calls = [];
  let deny = true;
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.ok(String(url).endsWith("/rpc/village_cafe_ai"));
    const body = JSON.parse(opts.body);
    calls.push(body.operation);
    assert.ok(!JSON.stringify(body).includes(token));
    return Response.json(deny ? null : { error: "limit" });
  });
  assert.equal((await chat(post("ai", input, auth))).status, 401);
  assert.deepEqual(calls, []);
  const headers = {
    ...auth,
    cookie: "village=" + token + "; village-app-chat=" + pass.value,
  };
  assert.equal(
    (await chat(post("ai", { ...input, text: "a".repeat(501) }, headers)))
      .status,
    400,
  );
  assert.equal((await chat(post("ai", input, headers))).status, 401);
  deny = false;
  assert.equal((await chat(post("ai", input, headers))).status, 429);
  assert.deepEqual(calls, ["reserve", "reserve"]);
});
test("catalogue stream boundaries, verified indices, truncated output and conservative billing", async () => {
  for (const text of [
    "책 추천해 줘",
    "Find me a book",
    "おすすめの本",
    "推薦一本書",
  ])
    assert.ok(bookRequest(text));
  const books = [{ book: { title: "모순", author: "양귀자" } }];
  const context = Array(10).fill({ question: "Q", answer: "A" });
  const request = payload("gpt-5.4-mini", "ko", "책 추천", context, "", books);
  assert.equal(request.messages.length, 11);
  assert.equal(request.store, false);
  const stream = (index, stop = true) =>
    new ReadableStream({
      start(controller) {
        const events = [
          { delta: { content: index } },
          { delta: { content: "\n한글" } },
          { finish_reason: stop ? "stop" : "length" },
        ];
        const s =
          events
            .map((c) => "data: " + JSON.stringify({ choices: [c] }) + "\n\n")
            .join("") + "data: [DONE]\n\n";
        for (const b of new TextEncoder().encode(s))
          controller.enqueue(Uint8Array.of(b));
        controller.close();
      },
    });
  let seen = "";
  const result = await consume(stream("0"), books, (d) => (seen += d));
  assert.equal(seen, "한글");
  assert.equal(result.entry, books[0]);
  await assert.rejects(consume(stream("3"), books, () => {}));
  await assert.rejects(consume(stream("0", false), books, () => {}));
  assert.equal(charge("gpt-5.4-mini"), 25000);
  assert.equal(
    charge("gpt-5.4-mini", { prompt_tokens: 1000, completion_tokens: 100 }),
    1200,
  );
  assert.equal(
    charge("gpt-5.4-nano", { prompt_tokens: 1000, completion_tokens: 100 }),
    325,
  );
});

test("authorized chat streams replies after a reservation and stores the completed exchange", async (t) => {
  const logs = [];
  t.mock.method(console, "info", (line) => logs.push(JSON.parse(line)));
  const app = await session(
    post("session", { viewId, code: randomUUID() + randomUUID() }),
  );
  const cookie = ["village", "village-app-chat"]
    .map((name) => name + "=" + app.cookies.get(name).value)
    .join("; ");
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    const data = JSON.parse(opts.body);
    if (String(url).includes("api.openai.com")) {
      calls.push("openai");
      assert.equal(data.model, "gpt-5.4-mini");
      assert.equal(data.store, false);
      assert.ok(!opts.body.includes(feed.nickname));
      return new Response(
        'data: {"choices":[{"delta":{"content":"반가워요."},"finish_reason":"stop"}]}\n\ndata: {"usage":{"prompt_tokens":100,"completion_tokens":20}}\n\ndata: [DONE]\n\n',
      );
    }
    calls.push(data.operation);
    if (data.operation === "reserve")
      return Response.json({
        history: [],
        preference: "",
        reservation: "r",
        generation: "g",
      });
    assert.equal(data.data.reservation, "r");
    assert.equal(data.data.micro, 165);
    assert.equal(data.data.item.answer, "반가워요.");
    return Response.json({ ok: true });
  });
  const r = await chat(
    post(
      "ai",
      { action: "chat", text: "안녕하세요", locale: "ko" },
      { ...auth, cookie },
    ),
  );
  assert.equal(r.status, 200);
  assert.deepEqual(
    (await r.text())
      .trim()
      .split("\n")
      .map((s) => JSON.parse(s)),
    [{ delta: "반가워요." }, { done: true }],
  );
  assert.deepEqual(calls, ["reserve", "openai", "finish"]);
  assert.equal(logs.length, 1);
  assert.equal(logs[0].usage.estimated_micro_usd, 165);
  assert.ok(
    logs[0].first_text_ms >= 0 && logs[0].total_ms >= logs[0].first_text_ms,
  );
  assert.ok(!JSON.stringify(logs).includes("안녕하세요"));
});

test("the reserved greeting model matches the stream, cost and settlement", async (t) => {
  const app = await session(
    post("session", { viewId, code: randomUUID() + randomUUID() }),
  );
  const cookie = ["village", "village-app-chat"]
    .map((name) => name + "=" + app.cookies.get(name).value)
    .join("; ");
  const logs = [];
  t.mock.method(console, "info", (line) => logs.push(JSON.parse(line)));
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    const data = JSON.parse(opts.body);
    if (data.operation === "reserve") {
      assert.equal(data.data.greeting, true);
      calls.push("reserve");
      return Response.json({
        history: [],
        preference: "",
        reservation: "r",
        generation: "g",
        model: "gpt-5.4-nano",
      });
    }
    if (data.operation === "finish") {
      calls.push("finish");
      assert.equal(data.data.micro, 45);
      assert.equal(data.data.item.answer, "반가워요.");
      return Response.json({ ok: true });
    }
    calls.push(data.model);
    return new Response(
      'data: {"choices":[{"delta":{"content":"반가워요. 카탈"}}]}\n\ndata: {"choices":[{"delta":{"content":"로그는 없어요."},"finish_reason":"stop"}]}\n\ndata: {"usage":{"prompt_tokens":100,"completion_tokens":20}}\n\ndata: [DONE]\n\n',
    );
  });
  const response = await chat(
    post(
      "ai",
      { action: "chat", text: "안녕하세요", locale: "ko" },
      { ...auth, cookie },
    ),
  );
  const visible = await response.text();
  assert.match(visible, /반가워요/);
  assert.doesNotMatch(visible, /카탈/);
  assert.deepEqual(calls, ["reserve", "gpt-5.4-nano", "finish"]);
  assert.equal(logs[0].model, "gpt-5.4-nano");
  assert.ok(logs[0].provider_first_ms >= 0);
  assert.ok(logs[0].provider_first_ms <= logs[0].first_text_ms);
  assert.equal(logs[0].usage.estimated_micro_usd, 45);
});

test("café resolves only issued cards, batches 100 guests and removes departed guests", async (t) => {
  const { joinCafe } = require("../src/app/app/village/cafe/room.ts");
  const events = {},
    waves = [],
    tracked = [];
  const batches = [];
  const state = Array.from({ length: 100 }, (_, i) => ({
    ticket: "guest" + i,
    pose: i === 99 ? 36 : i % 36,
    drink: -1,
  }));
  state.push({ ticket: "invalid", pose: 1, drink: -1 });
  let result;
  const fake = {
    on: (_, filter, cb) => {
      events[filter.event] = cb;
      return fake;
    },
    subscribe: (cb) => cb("SUBSCRIBED"),
    presenceState: () => ({ a: state }),
    track: async (data) => {
      tracked.push(data);
      return "ok";
    },
    send: async (data) => {
      events.hello(data);
      return "ok";
    },
  };
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.equal(url, "/api/library-notes/v1/live/visitors");
    const list = JSON.parse(opts.body);
    batches.push(list.length);
    return Response.json(
      list.map((id) =>
        id === "invalid" ? null : { id, expires: Date.now() / 1000 + 60 },
      ),
    );
  });
  globalThis.window = globalThis;
  const leave = joinCafe(
    { channel: () => fake },
    "guest2",
    () => ({ pose: 1, drink: -1 }),
    (value) => (result = value),
    (...args) => waves.push(args),
  );
  try {
    events.sync();
    await new Promise(setImmediate);
    assert.equal(result.visitors.length, 100);
    assert.deepEqual(batches, [64, 37]);
    assert.equal(result.visitors.find((v) => v.id === "guest35").pose, 35);
    assert.equal(result.visitors.find((v) => v.id === "guest99").pose, 0);
    assert.equal(new Set(result.visitors.map((v) => v.pose)).size, 36);
    assert.equal(result.visitors[0].id, "guest2");
    const notifications = [];
    const stop = result.onMessages((...args) => notifications.push(args));
    events.messages({ payload: { text: "forged" } });
    stop();
    events.messages({ payload: {} });
    assert.deepEqual(notifications, [[]]);
    result.update({ pose: 2, drink: 1 });
    assert.deepEqual(tracked.at(-1), { ticket: "guest2", pose: 2, drink: 1 });
    assert.equal(await result.react(0), true);
    assert.equal(await result.react(1), false);
    events.hello({ payload: { ticket: "invalid", code: 0 } });
    assert.deepEqual(waves, [["guest2", 0]]);
    state.shift();
    events.sync();
    await new Promise(setImmediate);
    assert.equal(result.visitors.length, 99);
  } finally {
    leave();
    delete globalThis.window;
  }
});
