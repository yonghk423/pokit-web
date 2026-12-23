// Run against a local dev server. No accounts, external navigation or real saves.
import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = new URL(process.argv[2] || "http://localhost:3000").origin;
assert(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
const posts = [
  ["yes24", 252513, "설국", "가와바타 야스나리", "https://www.yes24.com/product/goods/252513"],
  ["apple-books", 1486577298, "小王子", "聖修伯里", "https://books.apple.com/us/book/%E5%B0%8F%E7%8E%8B%E5%AD%90/id1486577298"],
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
    const errors = [], lookups = [];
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
    let unavailable = false;
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      if (url.origin !== base) return route.abort();
      if (url.pathname.startsWith("/api/library-notes/v1/"))
        return route.fulfill({ json: { mode: "on", csrf: "mock", nickname: "Leaf", posts, hasMore: false } });
      if (!url.pathname.startsWith("/api/")) return route.continue();
      const { operation, query, country } = Object.fromEntries(url.searchParams);
      lookups.push([url.pathname, operation, query, country]);
      if (unavailable) return route.fulfill({ status: 502, json: { error: "provider_error" } });
      if (operation !== "detail") return route.fulfill({ json: { text: "section-" + operation } });
      return route.fulfill({ json: { items: [{
        itemId: Number(query), description: "<b>소개 " + query + "</b>", pubDate: "2021-08-01",
      }] } });
    });
    await page.goto(base + "/app/village", { waitUntil: "domcontentloaded" });
    const modal = page.getByRole("dialog");
    const yes = page.getByRole("button", { name: /YES24 · 설국/ });
    const apple = page.getByRole("button", { name: /Apple Books · 小王子/ });
    await yes.waitFor();
    assert.deepEqual(lookups, []);
    await yes.click();
    await modal.getByText("소개 252513").waitFor();
    assert.equal(await modal.locator("h2").innerText(), "설국");
    for (const [name, section] of [["목차", "content"], ["저자 소개", "author"]]) {
      await modal.getByRole("button", { name: new RegExp(name) }).click();
      await modal.getByText("section-" + section).waitFor();
    }
    await page.keyboard.press("Escape");
    await modal.waitFor({ state: "detached" });
    await page.waitForFunction(() => document.activeElement?.matches('button[aria-haspopup="dialog"]'));
    await apple.click();
    await modal.getByText("소개 1486577298").waitFor();
    assert.equal(await modal.locator("h2").innerText(), "小王子");
    assert.match(await modal.innerText(), /Apple Books/);
    assert.doesNotMatch(await modal.innerText(), /YES24|목차|저자 소개/);
    assert.deepEqual(lookups.at(-1), ["/api/library-books", "detail", "1486577298", "us"]);
    assert.equal(await modal.evaluate(el => el.scrollWidth <= el.clientWidth), true);
    if (app) {
      assert.equal(await modal.getByRole("link").count(), 0);
      await modal.getByRole("button", { name: "서재에 담기" }).click();
      await modal.getByRole("button", { name: "책 보기" }).click();
      const [save, reveal] = await page.evaluate(() => window.sent.slice(-2));
      assert.equal(save.type, "daylight.notes.save.v1");
      assert.deepEqual(save.payload, posts[1].entry);
      assert.equal(reveal.type, "daylight.notes.reveal.v1");
      assert.equal(reveal.payload.requestId, save.requestId);
      await yes.click();
      await page.evaluate(() => window.receive("back", "test_back", {}));
      assert.equal(await page.evaluate(() => window.sent.at(-1).payload.result), "handled");
    } else {
      assert.equal(await modal.getByRole("link").getAttribute("href"), "https://books.apple.com/us/book/id1486577298");
      await modal.getByRole("button", { name: "닫기" }).click();
    }
    unavailable = true;
    await apple.click();
    await modal.getByText("정보를 불러오지 못했습니다.").waitFor();
    assert.equal(await modal.locator("h2").innerText(), "小王子");
    await modal.getByRole("button", { name: "닫기" }).click();
    await page.locator("main select").selectOption("ja");
    await yes.click();
    await modal.getByText("この本について").waitFor();
    assert.match(await modal.innerText(), /YES24/);
    assert.equal(page.url(), base + "/app/village");
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log("PASS: Village web and app previews, original editions, extras, back, save, reveal and lookup failure");
} finally {
  await browser.close();
}
