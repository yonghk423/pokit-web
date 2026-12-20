import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { NextRequest } from "next/server.js";
import { createHandler } from "../supabase/functions/daylight-chat/handler.ts";
import { POST, GET, DELETE } from "../src/app/api/library-chat/route.ts";

const config = {
  url: "https://db.example",
  databaseKey: "only-for-test",
  chatKey: "private",
  botToken: "test",
  signingSecret: "test-signing-key",
  team: "Team",
  channel: "Channel",
};
const thread = "1800000000.123456",
  reply = "1800000001.123456";
function signed(event, opts = {}) {
  const stamp = String(Math.floor(Date.now() / 1000) - (opts.delay || 0));
  const body = JSON.stringify(
    opts.body || { type: "event_callback", team_id: opts.team || config.team, event },
  );
  const sig = createHmac("sha256", opts.key || config.signingSecret)
    .update("v0:" + stamp + ":" + body)
    .digest("hex");
  return new Request("https://db.example/events", {
    method: "POST",
    body,
    headers: { "x-slack-request-timestamp": stamp, "x-slack-signature": "v0=" + sig },
  });
}

test("only signed, human replies in the support channel reach storage", async () => {
  const saved = [];
  const handler = createHandler(config, async (url, init) => {
    assert.ok(url.endsWith("/rpc/daylight_chat_reply"));
    saved.push(JSON.parse(init.body));
    return new Response(null, { status: 204 });
  });
  const event = {
    type: "message",
    user: "U1",
    channel: config.channel,
    text: "반가워요 &amp; hello",
    thread_ts: thread,
    ts: reply,
  };
  assert.equal((await handler(signed(event, { key: "wrong" }))).status, 401);
  assert.equal((await handler(signed(event, { delay: 380 }))).status, 401);
  assert.deepEqual(
    await (await handler(signed(null, { body: { type: "url_verification", challenge: "test" } }))).json(),
    { challenge: "test" },
  );
  await handler(signed(event, { team: "other" }));
  for (const change of [
    { bot_id: "B1" },
    { subtype: "message_changed" },
    { thread_ts: undefined },
    { ts: thread },
    { channel: "C2" },
    { user: undefined },
  ]) {
    assert.equal((await handler(signed({ ...event, ...change }))).status, 200);
  }
  assert.deepEqual(saved, []);
  await handler(signed(event));
  assert.deepEqual(saved, [{ p_thread: thread, p_ts: reply, p_body: "반가워요 & hello" }]);
});

test("first message makes one root, retries do not repost and followups stay in that thread", async () => {
  const posts = [],
    saved = [];
  let result = { id: "example-id", status: "send", thread: null };
  const handler = createHandler(config, async (url, init) => {
    if (url.endsWith("/daylight_chat_reserve")) return Response.json(result);
    if (url.endsWith("/chat.postMessage")) {
      posts.push(JSON.parse(init.body));
      return Response.json({ ok: true, channel: config.channel, ts: posts.length === 1 ? thread : reply });
    }
    assert.equal(init.method, "PATCH");
    saved.push(JSON.parse(init.body));
    return Response.json([{ id: result.id }]);
  });
  const send = (profile) =>
    handler(
      new Request("https://db.example/chat", {
        method: "POST",
        headers: { "x-daylight-chat": config.chatKey },
        body: JSON.stringify({
          owner: "a".repeat(64),
          message: { profile, id: crypto.randomUUID(), body: "<!channel> Hi" },
        }),
      }),
    );
  const profile = { country: "KR", age: "20–29", gender: "", source: "webview", locale: "ko" };
  assert.equal((await send(profile)).status, 200);
  result.status = "delivered";
  await send(profile);
  result.status = "limited";
  assert.equal((await send(profile)).status, 429);
  result = { ...result, status: "send", thread };
  await send();
  assert.equal(posts.length, 2);
  assert.equal(posts[0].thread_ts, undefined);
  assert.equal(posts[0].blocks[1].text.type, "plain_text");
  assert.ok(posts[0].text.includes("KR"));
  assert.equal(posts[1].thread_ts, thread);
  assert.deepEqual(saved, [
    { thread_ts: thread, slack_ts: thread },
    { thread_ts: thread, slack_ts: reply },
  ]);
});

test("visitors cannot set a Slack destination or other visitor's key", async () => {
  const url = "https://example.com/api/library-chat";
  const headers = {
    "x-library-chat": "1",
    "content-type": "application/json",
    host: "example.com",
    origin: "https://example.com",
  };
  const req = (args = {}) => new NextRequest(url, { headers, ...args });
  const cookie = GET(req()).headers.get("set-cookie");
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=strict/i);
  assert.notEqual(DELETE(req()).headers.get("set-cookie"), cookie);
  const data = { id: crypto.randomUUID(), body: "hello" };
  const post = (values, h = {}) =>
    POST(
      req({
        method: "POST",
        headers: { ...headers, cookie: cookie.split(";")[0], ...h },
        body: JSON.stringify({ ...data, ...values }),
      }),
    );
  assert.equal((await post({ thread_ts: thread })).status, 400);
  assert.equal((await post({ owner: "abc" })).status, 400);
  assert.equal((await post({ body: "   " })).status, 400);
  assert.equal((await post({ profile: { consent: false } })).status, 400);
  assert.equal((await post({ body: "a".repeat(8200) })).status, 413);
  assert.equal((await post({}, { origin: "https://other.example.com" })).status, 403);
});

test("first inquiries accept optional demographics without asserting consent", async (t) => {
  const saved = { ...process.env };
  t.after(() => { process.env = saved; });
  process.env.DAYLIGHT_CHAT_KEY = "x".repeat(40);
  process.env.DAYLIGHT_CHAT_URL = "https://chat.example";
  const sent = [];
  t.mock.method(globalThis, "fetch", async (_, init) => {
    sent.push(JSON.parse(init.body).message.profile);
    return Response.json({ sent: true });
  });
  const profile = { locale: "ko", source: "webview", country: "KR", gender: "", age: "20–29" };
  const submit = (fields) => POST(new NextRequest("https://example.com/api/library-chat", {
    method: "POST",
    headers: {
      "x-library-chat": "1", "content-type": "application/json",
      cookie: "daylight_inquiry=" + "a".repeat(64),
    },
    body: JSON.stringify({ id: crypto.randomUUID(), body: "hello", profile: fields }),
  }));
  assert.equal((await submit(profile)).status, 200);
  assert.deepEqual(sent[0], profile);
  assert.equal((await submit({ ...profile, country: "", age: "" })).status, 200);
  assert.equal((await submit({ ...profile, consent: true })).status, 200);
  assert.equal((await submit({ ...profile, age: "invalid" })).status, 400);
});

test("the web workspace can relay chat without forwarding the database key", async (t) => {
  const saved = { ...process.env };
  t.after(() => {
    process.env = saved;
  });
  delete process.env.DAYLIGHT_CHAT_KEY;
  delete process.env.DAYLIGHT_CHAT_URL;
  process.env.WORKSPACE_SUPABASE_SERVICE_KEY = "s".repeat(48);
  process.env.WORKSPACE_SUPABASE_URL = "https://db.example/";
  const scoped = createHmac("sha256", "s".repeat(48)).update("daylight-chat:relay:v1").digest("hex");
  const handler = createHandler({ ...config, workspaceKeys: [scoped] }, async (url, init) => {
    assert.ok(url.endsWith("/rpc/daylight_chat_history_if_changed"));
    const query = JSON.parse(init.body);
    assert.match(query.p_owner, /^[0-9a-f]{64}$/);
    return Response.json(query.p_latest ? { unchanged: true } : { messages: [] });
  });
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(url, "https://db.example/functions/v1/daylight-chat/chat");
    assert.ok(!JSON.stringify(init).includes("s".repeat(48)));
    return handler(new Request(url, init));
  });
  const req = new NextRequest("https://example.com/api/library-chat", {
    headers: { "x-library-chat": "1", cookie: "daylight_inquiry=" + "a".repeat(64) },
  });
  assert.deepEqual(await (await GET(req)).json(), { messages: [] });
  req.headers.set("x-chat-latest", crypto.randomUUID());
  assert.deepEqual(await (await GET(req)).json(), { unchanged: true });
  assert.equal((await handler(new Request("https://db.example/chat", { method: "POST" }))).status, 401);
});

test("edge bootstrap only handles same-origin first reads and never replaces an existing session", async () => {
  const { bootstrapChat } = await import("../src/lib/library-chat-session.ts");
  const request = (method = "GET", headers = {}, path = "/api/library-chat") =>
    new NextRequest("https://example.com" + path, {
      method, headers: { host: "example.com", "x-library-chat": "1", ...headers },
    });
  const first = bootstrapChat(request());
  assert.equal(first.status, 200);
  assert.deepEqual(await first.json(), { messages: [] });
  assert.equal(first.headers.get("cache-control"), "private, no-store");
  const cookie = first.headers.get("set-cookie");
  assert.match(cookie, /^daylight_inquiry=[a-f0-9]{64};/);
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=strict/i);
  assert.match(cookie, /Path=\/api\/library-chat;/i);
  assert.notEqual(cookie, bootstrapChat(request()).headers.get("set-cookie"));
  assert.equal(bootstrapChat(request("GET", { cookie: cookie.split(";")[0] })), undefined);
  for (const method of ["POST", "DELETE", "HEAD"]) assert.equal(bootstrapChat(request(method)), undefined);
  for (const headers of [{origin:"https://other.example.com"}, {"sec-fetch-site":"cross-site"}, {"x-library-chat":"0"}]) {
    assert.equal(bootstrapChat(request("GET", headers)), undefined);
  }
  assert.equal(bootstrapChat(request("GET", {}, "/api/other")), undefined);
});
