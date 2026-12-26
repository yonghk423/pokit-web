// Korean web search and the in-app picker both use the YES24 catalogue.
import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = new URL(process.argv[2] ?? "http://localhost:3000").origin;
assert(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
const browser = await chromium.launch();
try {
  for (const picker of [false, true]) {
    const page = await browser.newPage({ locale: "ko-KR", viewport: { width: picker ? 320 : 390, height: 844 } });
    const requests = [], errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.setDefaultTimeout(20000);
    if (picker) await page.addInitScript(() => {
      window.selections = [];
      window.ReactNativeWebView = { postMessage: raw => window.selections.push(JSON.parse(raw)) };
    });
    let lookup = Promise.withResolvers();
    await page.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.origin !== base) return route.abort();
      if (!url.pathname.startsWith("/api/")) return route.continue();
      const { operation, query, page } = Object.fromEntries(url.searchParams);
      if (query !== "어린 왕자") return route.fulfill({ json: { items: [] } });
      requests.push([url.pathname, operation, page]);
      await lookup.promise;
      return route.fulfill({ json: {
        items: [{
          itemId: 252513, title: "YES판 " + query, author: "생텍쥐페리",
          description: "책의 줄거리", coverUrl: "", pubDate: "", publisher: "",
          link: "https://www.yes24.com/product/goods/252513",
        }],
        hasMore: page === "1", totalPages: 2,
      } });
    });
    await page.goto(base + "/ko/app/library" + (picker ? "?pokit_app=1&picker=1#library-search" : ""), {
      waitUntil: "domcontentloaded", timeout: 50000,
    });
    const input = page.locator("#library-search");
    const search = page.locator('section[aria-label="제목·저자 검색"]');
    const modal = page.getByRole("dialog");
    await page.locator("[data-library-guide]>button").waitFor();
    assert.equal(await search.getByRole("group", { name: "검색할 서점" }).count(), 0);
    assert.equal(await search.getByRole("button", { name: /YES24|Apple Books/ }).count(), 0);
    await input.fill("어린 왕자");
    await input.press("Enter");
    const loading = search.locator('[data-book-loading][role="status"] svg[aria-hidden="true"]');
    await loading.waitFor();
    lookup.resolve();
    await search.getByRole("button", { name: /YES판 어린 왕자/ }).waitFor();
    assert.equal(await loading.count(), 0);
    assert.deepEqual(requests, [["/api/pokitstory-books", "search", "1"]]);
    lookup = Promise.withResolvers();
    await search.getByRole("button", { name: "다음", exact: true }).click();
    await loading.waitFor();
    lookup.resolve();
    await search.getByText(/2페이지/).waitFor();
    await loading.waitFor({ state: "detached" });
    assert.deepEqual(requests.at(-1), ["/api/pokitstory-books", "search", "2"]);
    await search.getByRole("button", { name: /YES판 어린 왕자/ }).click();
    await modal.getByText("책의 줄거리").waitFor();
    await modal.getByRole("button", { name: /목차/ }).waitFor();
    assert.match(await modal.innerText(), /YES24/);
    assert.doesNotMatch(await modal.innerText(), /Apple Books/);
    async function checkAction() {
      if (picker) {
        await modal.getByRole("button", { name: "이 책 선택" }).click();
        const msg = await page.evaluate(() => window.selections.at(-1));
        assert.equal(msg.source, "yes24");
        assert.equal(msg.type, "daylight.selectBook.v1");
      } else {
        const url = await modal.getByRole("link", { name: /에서 책 보기/ }).getAttribute("href");
        assert.equal(new URL(url).hostname, "www.yes24.com");
      }
      await page.keyboard.press("Escape");
    }
    await checkAction();
    const chart = page.locator("#library-charts ol button").first();
    if (await chart.count()) {
      await chart.click();
      await modal.getByRole("button", { name: /목차/ }).waitFor();
      await checkAction();
    }
    await search.getByRole("button", { name: "책장으로", exact: true }).first().click();
    assert.equal(await input.inputValue(), "");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log("PASS: Korean YES24-only search, pagination, chart identity, public and app book actions");
} finally {
  await browser.close();
}
