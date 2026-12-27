// Run against a local Next server with the same flags as LibraryPicker.
import assert from "node:assert/strict";
import { webkit } from "playwright";

const base = new URL(process.argv[2] ?? "http://127.0.0.1:3107").origin;
assert(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
const browser = await webkit.launch();
try {
  const context = await browser.newContext({
    locale: "en-US", isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 },
  });
  const errors = [];
  context.on("weberror", error => errors.push(error.error().message));
  const suffix = "?pokit_app=1&picker=1";
  const path = locale => base + "/" + locale + "/app/library";
  async function open(hash = "") {
    const page = await context.newPage();
    await page.addInitScript(() => {
      window.selections = [];
      window.ReactNativeWebView = {
        postMessage: raw => window.selections.push(JSON.parse(raw)),
      };
    });
    await page.goto(path("en") + suffix + hash, { waitUntil: "commit", timeout: 50000 });
    return page;
  }
  async function check(page, locale, hash = "") {
    await page.waitForURL(path(locale) + suffix + hash, { waitUntil: "domcontentloaded" });
    await page.locator('main[data-locale="' + locale + '"] #library-search').waitFor();
    const select = page.locator("body > header select");
    await select.waitFor();
    assert.equal(await select.inputValue(), locale);
    assert.deepEqual(await select.locator("option").allTextContents(), ["한국어", "English", "日本語", "繁體中文"]);
    assert.equal(await page.locator("body > header .header-app-cta:visible").count(), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  }
  const page = await open();
  await check(page, "en");
  await page.evaluate(() => localStorage.setItem("daylight.village.locale", "ja"));
  for (const locale of ["ja", "zh-TW", "ko"]) {
    await page.setViewportSize({ width: 320, height: 844 });
    await page.locator("body > header select").selectOption(locale);
    await check(page, locale);
  }
  assert.deepEqual(await page.evaluate(() => window.selections), []);
  await page.close();

  // A fresh presentation can start at a different locale from the app.
  // Restore only Library's own preference and keep the requested section.
  const categories = await context.newPage();
  await categories.goto(path("zh-TW") + suffix + "#library-categories", { waitUntil: "commit" });
  await check(categories, "ko", "#library-categories");
  assert.equal(await categories.evaluate(() => localStorage.getItem("daylight.village.locale")), "ja");
  await categories.close();

  const reopened = await open("#library-search");
  await check(reopened, "ko", "#library-search");
  await reopened.locator("body > header select").selectOption("en");
  await check(reopened, "en", "#library-search");
  await reopened.setViewportSize({ width: 1200, height: 900 });
  await reopened.locator('body > header button[lang="ko"]').click();
  await reopened.waitForURL(path("ko") + suffix + "#library-search", { waitUntil: "domcontentloaded" });
  await reopened.locator('body > header button[lang="ko"][aria-pressed=true]').waitFor();
  await reopened.setViewportSize({ width: 390, height: 844 });
  await check(reopened, "ko", "#library-search");
  await reopened.reload({ waitUntil: "domcontentloaded" });
  await check(reopened, "ko", "#library-search");
  const book = {
    itemId: 252513, title: "설국", author: "가와바타 야스나리", publisher: "",
    coverUrl: "", description: "책 소개", pubDate: "", link: "https://www.yes24.com/product/goods/252513",
  };
  await reopened.route("**/api/pokitstory-books?**", route =>
    route.fulfill({ json: { items: [book], hasMore: false, totalPages: 1 } }),
  );
  const search = reopened.locator("#library-search");
  await search.fill(book.title);
  await search.press("Enter");
  await reopened.locator(".library-result-title").filter({ hasText: book.title }).click();
  await reopened.getByRole("button", { name: "이 책 선택" }).click();
  const [selection] = await reopened.evaluate(() => window.selections);
  assert.equal(selection.type, "daylight.selectBook.v1");
  assert.equal(selection.source, "yes24");
  assert.equal(selection.book.itemId, book.itemId);
  await reopened.close();

  const web = await context.newPage();
  await web.goto(path("en"), { waitUntil: "domcontentloaded" });
  await web.locator("body > header button[popovertarget]").waitFor();
  assert.equal(web.url(), path("en"));
  assert.deepEqual(errors, []);
  console.log("Library WebView language, reopening, selection flags and browser isolation passed");
} finally {
  await browser.close();
}
