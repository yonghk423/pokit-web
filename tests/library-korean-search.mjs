// Korean library search should keep the selected edition's provider through the picker.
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
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      if (url.origin !== base) return route.abort();
      if (!url.pathname.startsWith("/api/")) return route.continue();
      const { operation, query, locale, page } = Object.fromEntries(url.searchParams);
      if (query !== "어린 왕자") return route.fulfill({ json: { items: [] } });
      requests.push([url.pathname, operation, query, locale, page]);
      const apple = url.pathname === "/api/library-books";
      const itemId = apple ? 1486577298 : 252513;
      return route.fulfill({ json: {
        items: [{
          itemId, title: (apple ? "Apple판 " : "YES판 ") + query, author: "생텍쥐페리",
          description: "책의 줄거리", coverUrl: "", pubDate: "", publisher: "",
          link: apple ? "https://books.apple.com/us/book/id1486577298" : "https://www.yes24.com/product/goods/252513",
        }],
        hasMore: page === "1", totalPages: 2,
      } });
    });
    await page.goto(base + "/ko/app/library" + (picker ? "?pokit_app=1&picker=1#library-search" : ""), {
      waitUntil: "domcontentloaded", timeout: 50000,
    });
    const group = page.getByRole("group", { name: "검색할 서점" });
    const store = name => group.getByRole("button", { name, exact: true });
    const input = page.locator("#library-search");
    const search = page.locator('section[aria-label="제목·저자 검색"]');
    const modal = page.getByRole("dialog");
    await page.locator("[data-library-guide]>button").waitFor();
    assert.equal(await store("YES24").getAttribute("aria-pressed"), "true");
    await input.fill("어린 왕자");
    await input.press("Enter");
    await search.getByRole("button", { name: /YES판 어린 왕자/ }).waitFor();
    await store("Apple Books").click();
    await search.getByRole("button", { name: /Apple판 어린 왕자/ }).waitFor();
    assert.equal(await input.inputValue(), "어린 왕자");
    assert.deepEqual(requests.at(-1), ["/api/library-books", undefined, "어린 왕자", "ko", "1"]);
    assert.equal(await store("Apple Books").getAttribute("aria-pressed"), "true");
    await search.getByRole("button", { name: "다음", exact: true }).click();
    await search.getByText(/2페이지/).waitFor();
    assert.equal(requests.at(-1)[4], "2");
    await search.getByRole("button", { name: /Apple판 어린 왕자/ }).click();
    await modal.getByText("책의 줄거리").waitFor();
    assert.doesNotMatch(await modal.innerText(), /YES24|목차/);
    assert.match(await modal.innerText(), /Apple Books/);
    async function checkAction(source) {
      if (picker) {
        await modal.getByRole("button", { name: "이 책 선택" }).click();
        const msg = await page.evaluate(() => window.selections.at(-1));
        assert.equal(msg.source, source);
        assert.equal(msg.type, "daylight.selectBook.v1");
      } else {
        const url = await modal.getByRole("link", { name: /에서 책 보기/ }).getAttribute("href");
        assert.equal(new URL(url).hostname, source === "yes24" ? "www.yes24.com" : "books.apple.com");
      }
      await page.keyboard.press("Escape");
    }
    await checkAction("apple-books");
    const chart = page.locator("#library-charts ol button").first();
    if (await chart.count()) {
      await chart.click();
      await modal.getByRole("button", { name: /목차/ }).waitFor();
      await checkAction("yes24");
    }
    await store("YES24").click();
    await search.getByRole("button", { name: /YES판 어린 왕자/ }).click();
    await modal.getByRole("button", { name: /목차/ }).waitFor();
    assert.equal(requests.at(-1)[4], "1");
    await checkAction("yes24");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log("PASS: Korean provider switching, pagination, chart identity, public and app book actions");
} finally {
  await browser.close();
}
