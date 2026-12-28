// node --import tsx --test tests/village-live.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { WebSocket } from "ws";
import { observe, readBadge, startMonitor, visitors } from "../scripts/village-monitor.mjs";

const require = createRequire(import.meta.url);
const root = process.env.VILLAGE_TEST_ROOT || "../src/app/api/library-notes/v1/";
const { NextRequest } = require("next/server");
const secret = randomBytes(32);
let result, input;
const rpc = require.resolve(root + "rpc.ts");
require.cache[rpc] = { id: rpc, loaded: true, exports: {
  headers: { "Cache-Control": "private, no-store" },
  target: () => ({ rpc: async (_, params) => { input = params; return result; } }),
} };
const { GET, POST } = require(root + "live/route.ts");
const { badge } = require(root + "live-server.ts");
const origin = "https://www.pokitstory.com";
const live = origin + "/api/library-notes/v1/live";
const env = {
  NODE_ENV: "production", VERCEL_ENV: "production",
  VILLAGE_OBSERVER_KEY: secret.toString("hex"),
  VILLAGE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
  VILLAGE_REALTIME_PUBLISHABLE_KEY: "sb_publishable_test",
};
const headers = { host: "www.pokitstory.com", origin, "content-type": "application/json" };
const post = (extra = {}) => POST(new NextRequest(live, {
  method: "POST", headers: { ...headers, ...extra }, body: JSON.stringify({ nickname: "spoof" }),
}));
test("only the production host issues anonymous or session-verified labels", async () => {
  Object.assign(process.env, env);
  assert.equal((await post({ origin: "http://localhost:3000" })).status, 403);
  assert.equal((await post({ host: "localhost:3000" })).status, 403);
  assert.equal((await post({ "x-village-view": "bad" })).status, 401);
  const proof = await (await GET(new Request(live, { headers }))).json();
  assert.ok(await readBadge(proof.proof, secret, "probe"));
  const a = await (await post()).json();
  assert.equal(input, undefined);
  const auth = { "x-village-view": "doc", "x-village-csrf": "csrf", cookie: "village=testsession" };
  result = { nickname: "비공개", posts: [], nameLimited: true };
  const hidden = await (await post(auth)).json();
  result = { nickname: "별빛", posts: [] };
  const b = await (await post(auth)).json();
  const c = await (await post(auth)).json();
  assert.deepEqual(input, { action: "list", data: {}, doc: "doc", csrf: "csrf", token: "testsession" });
  assert.doesNotMatch(JSON.stringify(b), /별빛|testsession|csrf|spoof/);
  const fake = await badge(randomBytes(32), "visitor", "잘못된 서명");
  assert.deepEqual(await visitors({ x: [a, a, b, c, hidden, { badge: fake },
    { badge: proof.proof }, { badge: "invalid" }] }, secret), { names: ["별빛"], guests: 2 });
  process.env.NODE_ENV = "development";
  assert.equal((await post()).status, 403);
});
test("monitor subscribes without registering; accepts only genuine presence and loses count on disconnect", async t => {
  const member = await badge(secret, "visitor", "별빛");
  const proof = await badge(secret, "probe");
  const listeners = {}, events = [];
  let disconnected = false;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, live);
    assert.equal(options.method, "GET");
    return Response.json({ proof });
  });
  const stop = observe(env, event => events.push(event), () => ({
    channel: () => ({
      on(type, _, fn) { listeners[type] = fn; return this; },
      subscribe(fn) { listeners.status = fn; },
      presenceState() { return { a: [{ badge: member }] }; },
    }),
    disconnect() { disconnected = true; },
  }));
  t.after(stop);
  listeners.status("SUBSCRIBED");
  listeners.presence();
  listeners.broadcast({ payload: { nickname: "spoof" } });
  await new Promise(resolve => setTimeout(resolve, 350));
  assert.deepEqual(events.find(e => e.state === "live")?.names, ["별빛"]);
  assert.deepEqual(events.at(-1), { type: "feed" });
  listeners.status("CHANNEL_ERROR");
  assert.deepEqual(events.at(-1), { type: "status", state: "offline" });
  stop();
  assert.ok(disconnected);
});
test("loopback WebSocket refuses foreign sites and client writes", async t => {
  const monitor = startMonitor({}, (_, send) => {
    send({ type: "status", state: "live", names: [], guests: 1 });
    return () => {};
  }, 0);
  t.after(() => monitor.close());
  await once(monitor.server, "listening");
  const endpoint = "ws://127.0.0.1:" + monitor.server.address().port + "/village";
  const bad = new WebSocket(endpoint, { origin });
  const [error] = await once(bad, "error");
  assert.match(error.message, /401/);
  const ws = new WebSocket(endpoint, { origin: "http://localhost:3000" });
  const [data] = await once(ws, "message");
  assert.equal(JSON.parse(data).guests, 1);
  ws.send("write");
  assert.equal((await once(ws, "close"))[0], 1008);
});

test("local monitor strips credentials and private fields and never writes to production", async t => {
  process.env.NODE_ENV = "development";
  delete process.env.VERCEL;
  delete process.env.CI;
  const { publicFeed } = require("../src/app/api/library-notes/v1/public-feed.ts");
  const url = "http://localhost:3000/api/library-notes/v1/posts";
  const get = (query = "", method = "GET", host = "localhost:3000") => publicFeed(new NextRequest(url + query, {
    method, headers: { host, authorization: "Bearer local", cookie: "village=private" },
  }));
  const calls = [];
  t.mock.method(globalThis, "fetch", async (destination, options) => {
    calls.push(String(destination));
    assert.equal(options.method, "GET");
    assert.equal(options.credentials, "omit");
    assert.equal(options.redirect, "error");
    assert.equal(options.headers, undefined);
    assert.equal(options.body, undefined);
    return Response.json({ posts: [{ id: "1", nickname: "소담", likes: 3, authorKey: "private" },
      { id: "2", reason: "숨김 처리된 글", moderated: true }],
      hasMore: false, mode: "on", csrf: "private" }, { headers: { "set-cookie": "village=bad" } });
  });
  const response = await get("?action=publish&url=evil");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("set-cookie"), null);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await response.json(), {
    posts: [{ id: "1", nickname: "소담", likes: 3 }], hasMore: false, mode: "on",
  });
  assert.equal((await get("?before=2026-12-24T01:02:03Z&id=9&token=private")).status, 200);
  assert.equal((await get("?before=bad&id=9")).status, 400);
  assert.equal((await get("", "POST")).status, 403);
  assert.equal((await get("", "GET", "www.pokitstory.com")).status, 403);
  process.env.NODE_ENV = "production";
  assert.equal((await get()).status, 403);
  assert.deepEqual(calls, [
    origin + "/api/library-notes/v1/posts?live=1",
    origin + "/api/library-notes/v1/posts?before=2026-12-24T01%3A02%3A03Z&id=9",
  ]);
});

test("production post and reaction writes schedule only an empty refresh hint", async t => {
  Object.assign(process.env, env);
  const source = require.resolve(root + "live-server.ts");
  const next = createRequire(source)("next/server");
  const { notifyReaders } = require(source);
  const jobs = [], calls = [];
  t.mock.method(next, "after", job => jobs.push(job));
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push({ url, options });
    return new Response(null, { status: 202 });
  });
  const req = new Request(origin + "/api/library-notes/v1/posts", { method: "POST", headers });
  for (const action of ["public", "list", "status", "bookmark"]) notifyReaders(req, action);
  assert.equal(jobs.length, 0);
  for (const action of ["publish", "edit", "heart", "remove", "rename", "activity"]) notifyReaders(req, action);
  assert.equal(jobs.length, 6);
  await Promise.all(jobs.map(job => job()));
  assert.equal(calls.length, 6);
  for (const { url, options } of calls) {
    assert.equal(url, "https://wvvtyaxsedpqiscogrwk.supabase.co/realtime/v1/api/broadcast");
    assert.deepEqual(JSON.parse(options.body), { messages: [{ topic: "village:live:v1", event: "feed", payload: {} }] });
    assert.equal(options.headers.apikey, "sb_publishable_test");
  }
});
