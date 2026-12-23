// Run after next build and next start. Pass the local server port as the first argument.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const origin = "http://127.0.0.1:" + Number(process.argv[2] ?? 3000);
const { routes } = JSON.parse(readFileSync(".next/prerender-manifest.json", "utf8"));
const browser = await chromium.launch();

async function checkLibrary(locale, query, bridge) {
  const path = "/" + locale + "/app/library";
  const params = new URL(origin + path + query).searchParams;
  const picker = bridge && params.get("picker") === "1";
  const inApp = bridge || params.get("pokit_app") === "1";
  const messages = JSON.parse(readFileSync("src/i18n/messages/" + locale + "/library.json", "utf8"));
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  if (bridge) {
    await page.addInitScript(() => {
      window.selections = [];
      window.ReactNativeWebView = { postMessage: raw => window.selections.push(JSON.parse(raw)) };
    });
  }

  // Delay hydration to catch a flash of the website navigation in the native app.
  const scripts = Promise.withResolvers();
  await page.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname.startsWith("/api/")) return route.fulfill({ json: { items: [] } });
    if (route.request().resourceType() === "script") await scripts.promise;
    return route.continue();
  });
  try {
    const response = await page.goto(origin + path + query, { waitUntil: "commit" });
    assert.equal(response.status(), 200);
    assert.match(response.headers()["x-nextjs-cache"], /^(HIT|STALE)$/);
    assert.match(response.headers()["cache-control"], /s-maxage=300\b/);
    await page.locator("#library-search").waitFor();
    await page.locator("footer").waitFor({ state: "attached" });
    const checkHeader = async () => {
      assert.equal(await page.locator("html").getAttribute("data-pokit-app"), inApp ? "1" : null);
      assert.equal(await page.locator("header a[aria-current=page]").first().isVisible(), !inApp);
      assert.equal(await page.locator("header span").getByText("Daylight", { exact: true }).isVisible(), inApp);
      assert.equal(await page.locator("footer").isVisible(), !inApp);
    };
    await checkHeader();
    scripts.resolve();
    await page.locator("[data-library-guide]>button").waitFor();
    await checkHeader();
    await page.locator("#library-charts ol button").first().click();
    const detail = page.locator('[role="dialog"][aria-modal=true]');
    const select = detail.getByRole("button", { name: messages["이 책 선택"], exact: true });
    await detail.waitFor();
    if (picker) {
      const title = await detail.locator("h2").textContent();
      await select.click();
      const selections = await page.evaluate(() => window.selections);
      assert.equal(selections.length, 1);
      assert.equal(selections[0].type, "daylight.selectBook.v1");
      assert.equal(selections[0].source, locale === "ko" ? "yes24" : "apple-books");
      assert.equal(selections[0].book.title, title);
      assert.ok(selections[0].book.itemId > 0);
      if (locale === "ko") {
        await page.keyboard.press("Escape");
        await page.locator("header button[popovertarget]").click();
        await page.locator('header [popover] a[href="/en/app/library"]').click();
        await page.waitForURL(origin + "/en/app/library" + query);
      }
    } else {
      assert.equal(await select.count(), 0);
      assert.ok(await detail.locator('a[target="_blank"][href*="yes24.com"],a[target="_blank"][href*="books.apple.com"]').count());
    }
    assert.deepEqual(errors, []);
    console.log(path + query, { bridge, picker, cache: response.headers()["x-nextjs-cache"] });
  } finally {
    scripts.resolve();
    await page.close();
  }
}

try {
  for (const locale of ["ko", "en", "ja", "zh-TW"]) {
    assert.equal(routes["/" + locale + "/app/library"]?.initialRevalidateSeconds, 300);
    await checkLibrary(locale, "?pokit_app=1&picker=1#library-search", true);
    await checkLibrary(locale, "", false);
  }
  await checkLibrary("ko", "?pokit_app=1", true);
  await checkLibrary("ko", "?pokit_app=1", false);
  await checkLibrary("ko", "?picker=1", true);
  await checkLibrary("ko", "?picker=1", false);
} finally {
  await browser.close();
}
