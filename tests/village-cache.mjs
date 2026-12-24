// node --import tsx --test tests/village-cache.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { NextRequest } = require("next/server");
const root = "../src/app/api/library-notes/v1/";
const headers = { "Cache-Control": "private, no-store" };
let result;
let input;
const target = () => ({ rpc: async (_, params) => { input = params; return result; } });
for (const [file, api] of [["rpc", { headers, target }], ["catalogue", {}]]) {
  const id = require.resolve(root + file + ".ts");
  require.cache[id] = { id, loaded: true, exports: api };
}
const { GET, POST } = require(root + "posts/route.ts");
const endpoint = "https://www.pokitstory.com/api/library-notes/v1/posts";
const session = { cookie: "village=local", "x-village-view": "local", "x-village-csrf": "local" };
function privateResponse(response) {
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.has("vercel-cdn-cache-control"), false);
}

test("only a successful public first page is shared", async () => {
  result = { posts: [], hasMore: false, mode: "on" };
  const publicFeed = await GET(new NextRequest(endpoint, { headers: session }));
  assert.equal(input.action, "public");
  assert.equal(input.token, null);
  assert.equal(input.doc, null);
  assert.equal(input.csrf, null);
  assert.equal(publicFeed.headers.get("vercel-cdn-cache-control"), "public, s-maxage=30");
  privateResponse(await GET(new NextRequest(endpoint + "?before=time&id=next")));
  privateResponse(await POST(new NextRequest(endpoint, {
    method: "POST", headers: session, body: JSON.stringify({action:"list", data:{scope:"mine"}}),
  })));
  assert.equal(input.action, "list");
  for (result of [{error:"limited",retryAfter:5}, {mode:"off",posts:[]}, null]) {
    privateResponse(await GET(new NextRequest(endpoint)));
  }
});
