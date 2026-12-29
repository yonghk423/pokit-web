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
  // Exercise dashboard rendering without credentials, telemetry writes or real feedback.
  let connected = true;
  const feedback = {
    id: "feedback",
    kind: "feedback",
    rating: 4,
    role: "기획",
    mode: "shared",
    created_at: "2026-01-01T00:00:00Z",
  };
  await page.route(origin + "/api/analytics/admin", (route) => {
    const request = route.request();
    assert.equal(request.headers().authorization, undefined);
    if (!connected) return route.fulfill({ status: 401, json: {} });
    const { action, status } = request.postDataJSON();
    if (action === "design-list")
      return route.fulfill({ json: { reviews: [], slack: false } });
    if (action === "status") feedback.review_status = status;
    else assert.equal(action, "stats");
    return route.fulfill({ json: { events: [feedback] } });
  });
  await page.route(origin + "/api/analytics", (route) => {
    assert.equal(route.request().postDataJSON().action, "lock");
    connected = false;
    return route.fulfill({ json: { ok: true } });
  });
  await navigate("/ko/ai-infra/admin");
  await page.getByText(/공유 문서에 제출된 의견 1건/).waitFor();
  assert.equal(await page.locator('input[type="password"]').count(), 0);
  assert.equal(await page.locator('a[href="/ko/ai-infra"]').count(), 0);
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await page.getByRole("button", { name: "최신 리뷰 조회" }).click();
  await page.getByText("Slack 연결이 필요합니다.").waitFor();
  const status = page.getByLabel("처리 상태", { exact: true });
  await status.selectOption("reviewing");
  await page.locator('select[aria-label="처리 상태"]:enabled option[value="reviewing"]:checked').waitFor({ state: "attached" });
  await page.getByRole("button", { name: "기기 연결 해제" }).click();
  await page.getByText(/전용 링크를 먼저 열어/).waitFor();
  assert.equal(connected, false);
  await page.reload();
  await page.getByText(/전용 링크를 먼저 열어/).waitFor();
  assert.equal(await page.locator('input[type="password"], main article').count(), 0);
  for (const route of ["/storybook", "/storybook/index.html", "/storybook/index.json", "/storybook/iframe.html"]) {
    const response = await context.request.get(route, { maxRedirects: 0 });
    assert.equal(response.status(), 410, route);
  }
  assert.deepEqual(errors, []);
  console.log("Distribution checks passed.");
} finally {
  await browser.close();
}
