// Run against next dev. No live channel, account, or external API required.
import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";

const base = new URL(process.argv[2] || "http://127.0.0.1:3198").origin;
assert(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch();
  try {
    for (const [app, width] of [
      [true, 390],
      [false, 1440],
      [true, 320],
    ]) {
      const page = await browser.newPage({
        locale: "ko-KR",
        viewport: { width, height: 880 },
        isMobile: app,
      });
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.setDefaultTimeout(14000);
      if (app)
        await page.addInitScript(() => {
          window.ReactNativeWebView = {
            postMessage(raw) {
              const m = JSON.parse(raw);
              if (m.type === "daylight.notes.ready.v1")
                window.dispatchEvent(
                  new MessageEvent("message", {
                    data: JSON.stringify({
                      type: "daylight.notes.init.v1",
                      viewId: "view",
                      requestId: m.requestId,
                      payload: {
                        locale: "ko",
                        code: "test",
                        features: ["social", "renew"],
                      },
                    }),
                  }),
                );
            },
          };
        });
      await page.route("**/api/library-notes/v1/**", (route) =>
        route.fulfill({
          json: {
            mode: "on",
            posts: [],
            hasMore: false,
            ...(app ? { nickname: "나무", csrf: "test" } : {}),
          },
        }),
      );
      const cafe = page.locator(".bc");
      const tabs = cafe.locator(".bc-tabs button");
      const seat = cafe.locator(".bc-guests button").first();
      const button = (name) => cafe.getByRole("button", { name });
      const pose = () =>
        seat.locator("[data-person]").getAttribute("data-person");
      const top = async () =>
        Math.round((await cafe.locator(".bc-action").boundingBox()).y);
      const url = base + "/app/village" + (app ? "" : "?room=cafe");
      await page.goto(url, { waitUntil: "domcontentloaded" });
      await tabs.nth(1).click();
      await seat.waitFor();
      assert.equal(await tabs.count(), app ? 3 : 2);
      await seat.click();
      const choices = cafe.locator(".bc-cast button[aria-pressed]");
      assert.equal(await choices.count(), 36);
      assert.equal(
        new Set(
          await choices
            .locator("[data-person]")
            .evaluateAll((nodes) => nodes.map((n) => n.dataset.person)),
        ).size,
        36,
      );
      await choices.nth(5).click();
      assert.equal(await pose(), "coffee-to-go");
      await seat.click();
      await choices.last().click();
      assert.equal(await pose(), "violet-skater");
      await button("주문하기").click();
      await button("말차").click();
      assert.equal(await seat.locator(".bc-cup").innerText(), "🍵");
      assert.equal(await pose(), "violet-skater");
      if (app) {
        await cafe.getByRole("switch").check();
        assert.match(await cafe.locator(".bc-share").innerText(), /나무/);
      }
      await page.evaluate(() => document.fonts.ready);
      const y = await top();
      await page.reload({ waitUntil: "domcontentloaded" });
      await seat.waitFor();
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await pose(), "violet-skater");
      assert.equal(await seat.locator(".bc-cup").innerText(), "🍵");
      assert.equal(await tabs.nth(1).getAttribute("aria-pressed"), "true");
      assert.ok(Math.abs((await top()) - y) < 2);
      assert.equal(await cafe.locator(".bc-guests button").count(), 1);
      assert.equal(await cafe.locator(".bc-dot").count(), 0);
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      );
      if (app) assert.equal(await cafe.getByRole("switch").isChecked(), false);
      await button("메뉴 변경").click();
      await button("메뉴 치우기").click();
      assert.equal(await seat.locator(".bc-cup").count(), 0);
      await tabs.first().click();
      await page.reload({ waitUntil: "domcontentloaded" });
      await tabs.first().waitFor();
      assert.equal(await tabs.first().getAttribute("aria-pressed"), "true");
      assert.deepEqual(errors, []);
      console.log("PASS", engine.name(), width, app ? "WebView" : "web");
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
