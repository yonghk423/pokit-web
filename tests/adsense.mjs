// Run against a local production build started with POKIT_CLOUD_RUN=production.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium, expect } from "@playwright/test";

const origin = new URL(process.argv[2] ?? "http://127.0.0.1:3107").origin;
assert(["127.0.0.1", "localhost"].includes(new URL(origin).hostname));
const publisher = readFileSync(new URL("../public/ads.txt", import.meta.url), "utf8")
  .match(/^google\.com,\s*(pub-\d+),\s*DIRECT,/m)[1];
const src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-" + publisher;
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  // Never generate impressions or analytics events from a test.
  await page.route("**/*", route => new URL(route.request().url()).origin === origin
    ? route.continue()
    : route.abort());
  const script = page.locator('script[src*="adsbygoogle.js"]');
  for (const locale of ["ko", "en", "ja", "zh-TW"]) {
    const response = await page.goto(origin + "/" + locale + "/privacy", { waitUntil: "domcontentloaded" });
    assert.equal(response.status(), 200);
    await expect(script).toHaveCount(1);
    await expect(page.locator("head script[async][crossorigin=anonymous][src*='adsbygoogle.js']")).toHaveAttribute("src", src);
    const notice = page.locator("#advertising");
    await expect(notice.getByRole("link")).toHaveCount(2);
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(notice).toBeVisible();
      assert(await notice.evaluate(el => el.scrollWidth <= el.clientWidth), locale + " " + width);
    }
  }
  for (const path of ["/ko?pokit_app=1", "/ko/app/library?pokit_app=1&picker=1", "/app/village", "/en/yourday-web"]) {
    const response = await page.goto(origin + path, { waitUntil: "domcontentloaded" });
    assert.equal(response.status(), 200, path);
    await expect(script).toHaveCount(0);
  }
  assert.deepEqual(errors, []);
  console.log("AdSense script, localized disclosures and app exclusions passed.");
} finally {
  await browser.close();
}
