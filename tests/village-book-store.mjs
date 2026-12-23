// Run against a local dev server. Intercept the product navigations before they leave the browser.
import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = new URL(process.argv[2] || "http://localhost:3000").origin;
assert(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
const posts = [
  ["yes24", 252513, "설국", "가와바타 야스나리", "https://www.yes24.com/product/goods/252513"],
  ["apple-books", 1486577298, "小王子", "聖修伯里", "https://books.apple.com/us/book/%E5%B0%8F%E7%8E%8B%E5%AD%90/id1486577298"],
  ["apple-books", 101, "星の王子さま", "著者", "https://books.apple.com/jp/book/test/id101?l=ja"],
  ["apple-books", 102, "測試", "作者", "https://books.apple.com/tw/book/id102"],
  ["apple-books", 103, "Unmatched", "A", "https://books.apple.com/us/book/id104"],
  ["apple-books", 104, "Unknown", "A", "https://example.com/us/book/id104"],
  ["yes24", 0, "Invalid", "A", ""],
].map(([source, itemId, title, author, link]) => ({
  id: String(itemId), likes: 1, nickname: "Leaf", reason: "추천해요.",
  createdAt: new Date().toISOString(), mine: false, version: 1,
  entry: { source, book: { itemId, title, author, link } },
}));
const browser = await chromium.launch();
try {
  for (const app of [true, false]) {
    const page = await browser.newPage({ locale: "ko-KR", viewport: { width: 320, height: 800 } });
    page.setDefaultTimeout(15000);
    const errors = [], navigations = [], lookups = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("popup", () => errors.push("unexpected popup"));
    if (app) await page.addInitScript(() => {
      window.sent = [];
      window.receive = (action, requestId, payload) => window.dispatchEvent(new MessageEvent("message", {
        data: JSON.stringify({ type: "daylight.notes." + action + ".v1", viewId: "test", requestId, payload }),
      }));
      window.ReactNativeWebView = {
        postMessage(raw) {
          const packet = JSON.parse(raw);
          window.sent.push(packet);
          if (packet.type === "daylight.notes.ready.v1")
            window.receive("init", packet.requestId, { locale: "ko", code: "mock", features: ["reveal"] });
          if (packet.type === "daylight.notes.save.v1")
            window.receive("saved", packet.requestId, { result: "added" });
        },
      };
    });

    await page.route("**/*", route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== base) {
        if (!request.isNavigationRequest()) return route.abort();
        navigations.push([url.href, request.frame() === page.mainFrame()]);
        return route.fulfill({ status: 204 });
      }
      if (url.pathname.startsWith("/api/library-notes/v1/"))
        return route.fulfill({ json: { mode: "on", csrf: "mock", nickname: "Leaf", posts, hasMore: false } });
      if (!url.pathname.startsWith("/api/")) return route.continue();
      lookups.push(url.pathname);
      return route.abort();
    });
    await page.goto(base + "/app/village", { waitUntil: "domcontentloaded" });
    const cards = page.locator("article");
    await cards.last().waitFor();
    const expected = [
      "https://www.yes24.com/product/goods/252513",
      "https://books.apple.com/us/book/id1486577298",
      "https://books.apple.com/jp/book/id101",
      "https://books.apple.com/tw/book/id102",
    ];
    assert.equal(await cards.count(), posts.length);
    assert.equal(await cards.getByRole("link").count(), expected.length);
    for (const [i, href] of expected.entries()) {
      const link = cards.nth(i).getByRole("link");
      assert.equal(await link.getAttribute("href"), href);
      assert.equal(await link.getAttribute("target"), null);
      assert.equal(await link.getAttribute("rel"), "noreferrer");
      const request = page.waitForRequest(req => req.url() === href && req.isNavigationRequest());
      await link.click();
      await request;
      assert.equal(await page.getByRole("dialog").count(), 0);
    }
    assert.deepEqual(navigations, expected.map(href => [href, true]));
    assert.deepEqual(lookups, []);
    assert.equal(page.url(), base + "/app/village");
    if (app) {
      const card = cards.nth(1);
      await card.getByRole("button", { name: /서재에 담기/ }).click();
      await card.getByRole("button", { name: "책 보기" }).click();
      const [save, reveal] = await page.evaluate(() => window.sent.slice(-2));
      assert.equal(save.type, "daylight.notes.save.v1");
      assert.deepEqual(save.payload, posts[1].entry);
      assert.equal(reveal.type, "daylight.notes.reveal.v1");
      assert.equal(reveal.payload.requestId, save.requestId);
    }
    await page.locator("main select").selectOption("ja");
    assert.deepEqual(await cards.locator("a").evaluateAll(links => links.map(a => a.href)), expected);
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log("PASS: Village web and app direct store links, original editions, invalid entries, save and reveal");
} finally {
  await browser.close();
}
