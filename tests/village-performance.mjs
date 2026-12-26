// Run against a local Next server. The session, feed and native bridge are fixtures.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { readFileSync } from "node:fs";

const base = new URL(process.argv[2] ?? "http://127.0.0.1:3198").origin;
assert(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
const entry = JSON.parse(readFileSync(new URL("./village.contract.json", import.meta.url))).save.payload;
const note = i => ({
  id: String(i), nickname: "Reader", reason: "Book " + i, entry, version: 1,
  liked: false, likes: 0, mine: false, createdAt: new Date().toISOString(),
});
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.addInitScript(() => {
    const now = Date.now;
    window.offset = 0;
    Date.now = () => now() + window.offset;
    window.emit = (action, payload = {}, requestId = "event") => {
      window.dispatchEvent(new MessageEvent("message", {data: JSON.stringify({
        type: "daylight.notes." + action + ".v1", viewId: "test", requestId, payload,
      })}));
    };
    window.ReactNativeWebView = { postMessage(raw) {
      const {type, requestId} = JSON.parse(raw);
      if (type === "daylight.notes.ready.v1") window.emit("init", {code:"test", locale:"en"}, requestId);
    }};
  });
  let lists = 0, pages = 0;
  const hold = Promise.withResolvers();
  await page.route("**/*", async route => {
    const req = route.request(), url = new URL(req.url());
    if (url.origin !== base) return route.abort();
    if (!url.pathname.startsWith("/api/")) return route.continue();
    if (!url.pathname.includes("library-notes")) return route.abort();
    assert.equal(req.method(), "POST");
    const {action, data} = req.postDataJSON();
    const send = (posts, hasMore = false) => route.fulfill({json:{posts, hasMore, csrf:"fixture", nickname:"Reader", mode:"on"}});
    if (!action) return send(Array.from({length:12}, (_, i) => note(i)), true);
    if (action === "heart") return send([{...note(0), liked:true, likes:1}]);
    assert.equal(action, "list");
    if (data.before) {
      pages++;
      assert.equal(data.before.id, "11");
      return send([note(11), note(12)]);
    }
    lists++;
    if (lists === 1) await hold.promise;
    return send([note(99)]);
  });
  await page.goto(base + "/app/village", {waitUntil:"domcontentloaded"});
  const cards = page.locator("article");
  await cards.nth(11).waitFor();
  const tailState = () => page.locator(".cafe-tail").evaluate(node => getComputedStyle(node).animationPlayState);
  assert.equal(await tailState(), "running");
  await page.evaluate(() => { window.emit("resume"); window.scrollTo(0, 420); });
  await page.waitForFunction(() => scrollY > 0);
  await page.locator('.compact-scene[data-paused="true"]').waitFor({ state: "attached" });
  assert.equal(await tailState(), "paused");
  assert.equal(lists, 0);
  await page.evaluate(() => { window.offset += 31000; window.emit("resume"); });
  assert.equal(await page.evaluate(() => scrollY), 420);
  assert.equal(lists, 0);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await cards.nth(12).waitFor();
  assert.equal(pages, 1);
  assert.equal(await cards.count(), 13);
  await page.evaluate(() => window.scrollTo(0,0));
  await page.locator('.compact-scene[data-paused="false"]').waitFor();
  assert.equal(await tailState(), "running");
  await page.waitForRequest(r => r.url().endsWith("/posts") && r.postDataJSON().action==="list", {timeout:3000}).catch(()=>assert.equal(lists,1));
  await page.evaluate(() => { window.emit("resume"); window.emit("resume"); });
  const heart = cards.first().locator("button[aria-pressed]").first();
  await heart.click();
  await page.waitForSelector('article button[aria-pressed=true][aria-busy=false]');
  const response = page.waitForResponse(r => r.url().endsWith("/posts") && r.request().postDataJSON().action==="list");
  hold.resolve();
  await (await response).finished();
  assert.equal(lists, 1);
  assert.equal(await heart.getAttribute("aria-pressed"), "true");
  await page.evaluate(() => window.emit("resume"));
  // A click below the illustrated header can scroll the reader away from
  // the top. In that case the retained feed only refreshes upon returning.
  if (await page.evaluate(() => window.scrollY > 0)) {
    assert.equal(lists, 1);
    await page.evaluate(() => window.scrollTo(0, 0));
  }
  await cards.first().getByText("Book 99").waitFor();
  assert.equal(lists, 2);
  assert.deepEqual(errors, []);
  console.log("PASS: retained scroll, pagination, deduplication, reaction race and resume refresh");
} finally {
  await browser.close();
}
