import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const origin = "http://127.0.0.1:3483";
const browser = await chromium.launch();
try {
  for (const locale of ["ko", "en", "ja", "zh-TW"]) {
    const m = JSON.parse(readFileSync(`src/i18n/messages/${locale}/nana.json`, "utf8"));
    for (const path of ["", "/support", "/app/library?pokit_app=1&picker=1"]) {
      const library = path.includes("library");
      const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
      page.setDefaultTimeout(6000);
      page.setDefaultNavigationTimeout(30000);
      const errors = [];
      const requests = [];
      const submissions = [];
      page.on("pageerror", e => errors.push(e.message));
      if (library) await page.addInitScript(() => { window.ReactNativeWebView = { postMessage() {} }; });
      await page.route("**/*", route => {
        const req = route.request();
        if (!req.url().startsWith(origin + "/")) return route.abort();
        if (req.url().includes("/api/library-chat")) {
          requests.push(req.method());
          if (req.method() === "POST") {
            submissions.push(req.postDataJSON());
            return route.fulfill({ json: { sent: submissions.length > 1 } });
          }
          return route.fulfill({ json: { messages: [] } });
        }
        return route.continue();
      });
      await page.goto(origin + "/" + locale + path, { waitUntil: "domcontentloaded" });
      const launcher = page.locator("[data-library-guide]>button[aria-haspopup=dialog]");
      const dialog = page.locator("dialog[open]");
      const feedback = dialog.getByRole("button", { name: m["운영자에게 피드백 보내기"], exact: true });
      async function checkFocus(button) {
        const chunk = page.waitForResponse(response =>
          response.request().resourceType() === "script" && response.ok());
        await button.focus();
        await (await chunk).finished();
        assert.deepEqual(requests, []);
      }
      if (library) {
        await launcher.focus();
        assert.deepEqual(requests, []);
        assert.equal(await dialog.count(), 0);
        await launcher.press("Enter");
      } else {
        await launcher.click();
      }
      await feedback.waitFor();
      assert.equal(await dialog.locator("button").count(), library ? 6 : 3);
      assert.deepEqual(requests, []);
      if (library) {
        await checkFocus(feedback);
        assert.equal(await dialog.locator("textarea").count(), 0);
        await feedback.press("Enter");
      } else {
        await feedback.click();
      }
      await dialog.locator("textarea").fill("draft");
      await dialog.getByRole("button", { name: m["대화 닫기"], exact: true }).click();
      await dialog.waitFor({state:"hidden"});
      await launcher.click();
      await feedback.click();
      assert.equal(await dialog.locator("textarea").inputValue(), "draft");
      assert.deepEqual(requests, ["GET", "GET"]);
      if (library) {
        const country = dialog.getByRole("combobox", { name: m["국적"] });
        const send = dialog.getByRole("button", { name: m["보내기"], exact: true });
        await country.tap();
        await country.fill("zzzxxx");
        await dialog.getByText(m["일치하는 국가가 없어요."]).waitFor();
        await country.fill({ ko: "한국", ja: "韓国", en: "South Ko", "zh-TW": "南韓" }[locale]);
        await dialog.getByRole("option").first().tap();
        const selected = dialog.locator("input[name=country]");
        assert.equal(await selected.inputValue(), "KR");
        await country.tap();
        await country.fill(" jp ");
        await country.press("Enter");
        assert.equal(await selected.inputValue(), "JP");
        assert.equal(submissions.length, 0);
        await send.tap();
        await dialog.getByRole("alert").waitFor();
        const thanks = dialog.getByRole("status").getByText(m["피드백 감사합니다!"]);
        assert.equal(await thanks.count(), 0);
        assert.equal(await dialog.locator("textarea").inputValue(), "draft");
        assert.equal(await selected.inputValue(), "JP");
        await send.tap();
        await thanks.waitFor();
        assert.equal(await dialog.locator("textarea").count(), 0);
        const shown = Date.now();
        await dialog.waitFor({ state: "hidden" });
        assert.ok(Date.now() - shown >= 1500);
        await launcher.tap();
        await feedback.waitFor();
        assert.equal(await thanks.count(), 0);
        assert.equal(submissions.length, 2);
        assert.equal(submissions[1].profile.country, "JP");
        assert.equal(submissions[1].id, submissions[0].id);
      }
      assert.deepEqual(errors, []);
      console.log(locale, path || "/", "OK");
      await page.close();
    }
  }
} finally {
  await browser.close();
}
