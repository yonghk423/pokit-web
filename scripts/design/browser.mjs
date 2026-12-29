import { chromium, expect } from "@playwright/test";
import { createRequire } from "node:module";
import assert from "node:assert/strict";

const origin = process.env.POKIT_MCP_ORIGIN ?? "http://localhost:3000";
const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
});
try {
  const page = await browser.newPage({
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  for (const path of ["/ko/ai-infra", "/ko/ai-infra/design-system", "/ko/ai-infra/marketplace"]) {
    assert.equal((await page.request.get(origin + path)).status(), 410, path);
  }
  await page.goto(origin + "/ko", { waitUntil: "domcontentloaded" });
  const footer = page.locator("footer nav[aria-label=Information]");
  await expect(footer).toBeVisible();
  await expect(footer.locator('a[href*="ai-infra"]')).toHaveCount(0);
  await page.addScriptTag({
    path: createRequire(import.meta.url).resolve("axe-core/axe.min.js"),
  });
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 990 });
    await expect(footer.locator('a[href="/ko/privacy"]')).toBeVisible();
    await expect(footer.locator('a[href="/ko/support"]')).toBeVisible();
    const bounds = await footer.boundingBox();
    assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width, "overflow " + width);
    const issues = await footer.evaluate(async (node) =>
      (await window.axe.run(node, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
      })).violations.map((issue) => issue.id),
    );
    assert.deepEqual(issues, []);
    console.log("푸터 접근성 확인", width);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
