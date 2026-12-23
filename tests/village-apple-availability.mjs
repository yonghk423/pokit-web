// node --import tsx --test tests/village-apple-availability.mjs
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const { GET } = createRequire(import.meta.url)("../src/app/api/library-books/route.ts");
const item = {
  kind: "ebook", trackId: 101, trackViewUrl: "https://books.apple.com/jp/book/title/id101?l=ja", price: 500,
};
const japan = { "x-vercel-ip-country": "JP" };
const catalog = (...results) => Response.json({ resultCount: results.length, results });
function lookup(headers, query = "101") {
  return GET(new Request(
    "https://example.com/api/library-books?operation=availability&locale=ja&country=us&query=" + query,
    { headers },
  ));
}

test("use the visitor country, ignore the requested store and language, and never share the decision", async t => {
  const upstream = t.mock.method(globalThis, "fetch", async url => {
    const country = new URL(url).searchParams.get("country");
    return country === "jp" ? catalog(item) : catalog();
  });
  for (const [headers, expected] of [
    [japan, "jp"], [{ ...japan, "cf-ipcountry": "KR", "cf-ray": "123" }, null],
    [{ "cf-ipcountry": "jp" }, "jp"],
  ]) {
    const response = await lookup(headers);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    assert.deepEqual(await response.json(), { itemId: 101, country: expected });
  }
  assert.deepEqual(upstream.mock.calls.map(call => call.arguments[0]), ["jp", "kr", "jp"].map(code =>
    "https://itunes.apple.com/lookup?id=101&country=" + code + "&entity=ebook"));
});

test("unknown location, proxy-only location and invalid IDs never query Apple", async t => {
  const upstream = t.mock.method(globalThis, "fetch", async () => catalog(item));
  for (const headers of [{}, { ...japan, "cf-ray": "123" }, { ...japan, "cf-ipcountry": "XX" },
    { ...japan, "cf-ipcountry": "T1" }, { "x-vercel-ip-country": "US,JP" }]) {
    assert.deepEqual(await (await lookup(headers)).json(), { itemId: 101, country: null });
  }
  for (const id of ["0", "-1", "1e2", "9007199254740992"]) {
    assert.equal((await lookup(japan, id)).status, 400);
  }
  assert.equal(upstream.mock.callCount(), 0);
});

test("only an exact, priced ebook listing in the visitor storefront qualifies, including free titles", async t => {
  let listing = item;
  t.mock.method(globalThis, "fetch", async () => catalog(listing));
  for (const invalid of [
    { kind: "song" }, { trackId: 102 }, { price: undefined }, { price: -1 },
    { trackViewUrl: "https://books.apple.com/us/book/id101" },
    { trackViewUrl: "https://books.apple.com/jp/book/id102" },
    { trackViewUrl: "https://example.com/jp/book/id101" },
  ]) {
    listing = { ...item, ...invalid };
    assert.deepEqual(await (await lookup(japan)).json(), { itemId: 101, country: null });
  }
  listing = { ...item, price: 0 };
  assert.deepEqual(await (await lookup(japan)).json(), { itemId: 101, country: "jp" });
});

test("provider failures never return a store or a cacheable response", async t => {
  t.mock.method(globalThis, "fetch", async () => { throw new Error("timeout"); });
  const response = await lookup(japan);
  assert.equal(response.status, 502);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await response.json(), { error: "provider_error" });
});

function appLookup(headers, ids = "101,102,103,101") {
  return GET(new Request(
    "https://example.com/api/library-books?operation=app-availability&country=us&query=" + ids, { headers },
  ));
}

test("app lookup groups unique IDs and matches each local listing independently", async t => {
  const upstream = t.mock.method(globalThis, "fetch", async () => catalog(
    { ...item, trackId: 103, trackViewUrl: "https://books.apple.com/jp/book/id103", price: 0 },
    { ...item, trackId: 104, trackViewUrl: "https://books.apple.com/jp/book/id104" },
    { ...item, trackId: 102, trackViewUrl: "https://books.apple.com/us/book/id102" },
    item,
  ));
  const response = await appLookup(japan);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await response.json(), { items: [
    { itemId: 101, country: "jp" }, { itemId: 103, country: "jp" },
  ] });
  assert.equal(upstream.mock.callCount(), 1);
  assert.equal(upstream.mock.calls[0].arguments[0], "https://itunes.apple.com/lookup?id=101,102,103&country=jp&entity=ebook");
});

test("unknown or unsupported app markets return no links or saves, without contacting Apple", async t => {
  const upstream = t.mock.method(globalThis, "fetch", async () => catalog(item));
  for (const headers of [{}, { ...japan, "cf-ipcountry": "KR" }, { "x-vercel-ip-country": "FR" }]) {
    const response = await appLookup(headers);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    assert.deepEqual(await response.json(), { items: [] });
  }
  for (const ids of ["", "101,", "101,-1", "101,1e2", Array(21).fill("101").join(",")]) {
    assert.equal((await appLookup(japan, ids)).status, 400);
  }
  assert.equal(upstream.mock.callCount(), 0);
});
