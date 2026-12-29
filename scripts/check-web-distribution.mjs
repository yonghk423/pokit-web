import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const origin = new URL(process.argv[2] || "http://127.0.0.1:3138").origin;
const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
});
try {
  const context = await browser.newContext({ baseURL: origin });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("response", (response) => {
    if (
      response.url().startsWith(origin + "/storybook/") &&
      response.status() >= 400
    )
      errors.push([response.status(), response.url()]);
  });
  const navigate = async (path) => {
    const result = await page.goto(path, { waitUntil: "domcontentloaded" });
    assert.equal(result.status(), 200, path);
    console.log(result.url());
  };
  const retired = ["", "/design-system", "/marketplace", "/marketplace/privacy", "/marketplace/terms", "/review"];
  for (const locale of ["ko", "en", "ja", "zh-TW"]) {
    for (const suffix of retired) {
      const path = "/" + locale + "/ai-infra" + suffix;
      const response = await context.request.get(path, { maxRedirects: 0 });
      assert.equal(response.status(), 410, path);
    }
  }
  for (const path of ["/ai", "/ai-infra", "/ko/ai", "/ja/ai/marketplace", "/ai-infra/design-system?token=brand"]) {
    const response = await context.request.get(path);
    assert.equal(response.status(), 410, path);
  }
  console.log("Retired public tools and aliases return 410");
  await navigate("/ko");
  const footer = page.locator("footer nav[aria-label=Information]");
  await footer.waitFor({ state: "attached" });
  assert.equal(await footer.locator("a[href*='ai-infra']").count(), 0);
  for (const path of ["/ko/privacy", "/ko/support"]) {
    assert.equal(await footer.locator(`a[href="${path}"]`).count(), 1);
  }
  const zip = await context.request.get("/downloads/web-brief.zip");
  assert.ok(
    (await zip.body()).equals(readFileSync("public/downloads/web-brief.zip")),
  );
  for (const prefix of ["", "/ko", "/en", "/ja", "/zh-TW"]) {
    for (const suffix of ["/ai/admin", "/ai-infra/admin"]) {
      const path = prefix + suffix;
      const response = await context.request.get(path, { maxRedirects: 0 });
      assert.equal(response.status(), 410, path);
    }
  }
  const retiredAdmin = await context.request.post("/api/analytics/admin", { data: { action: "stats" } });
  assert.equal(retiredAdmin.status(), 404);
  // Local checkouts do not require a production analytics database.
  if (["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname)) {
    await page.route(origin + "/api/analytics", (route) =>
      route.fulfill({
        json: {
          visitor: true,
          settings: { app: "", web: "", widgets: [] },
          snapshots: {},
          reports: [],
          google: false,
          scheduled: false,
          ai: false,
        },
      }),
    );
  }
  await navigate("/infra");
  await page.getByRole("button", { name: "지표 편집" }).waitFor();
  assert.equal(await page.locator('a[href="/ko/ai-infra/admin"]').count(), 0);
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  for (const route of ["/storybook", "/storybook/index.html", "/storybook/index.json", "/storybook/iframe.html"]) {
    const response = await context.request.get(route, { maxRedirects: 0 });
    assert.equal(response.status(), 410, route);
  }
  assert.deepEqual(errors, []);
  console.log("Distribution checks passed.");
} finally {
  await browser.close();
}
