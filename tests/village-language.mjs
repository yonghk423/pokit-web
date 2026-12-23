import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const url =
  (process.env.VILLAGE_TEST_ORIGIN ?? "http://localhost:3107") + "/app/village";
const book = JSON.parse(
  readFileSync(new URL("./village.contract.json", import.meta.url)),
).save.payload;
const browser = await chromium.launch();
try {
  for (const embedded of [false, true]) {
    const page = await browser.newPage({
      locale: "en-US",
      viewport: { width: 320, height: 740 },
    });
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    let requests = 0;
    await page.route("**/api/library-notes/v1/**", async (route) => {
      requests++;
      await route.fulfill({
        json: { mode: "on", csrf: "mock", nickname: "Leaf", posts: [], hasMore: false },
      });
    });
    if (embedded)
      await page.addInitScript((entry) => {
        window.languages = [];
        window.ReactNativeWebView = {
          postMessage(raw) {
            const { type, requestId, payload } = JSON.parse(raw);
            const action = type.split(".")[2];
            const send = (reply, data) =>
              queueMicrotask(() =>
                window.dispatchEvent(
                  new MessageEvent("message", {
                    data: JSON.stringify({
                      type: "daylight.notes." + reply + ".v1",
                      viewId: "test",
                      requestId,
                      payload: data,
                    }),
                  }),
                ),
              );
            if (action === "ready")
              send("init", {
                locale: "ko",
                code: "mock",
                features: ["language", "editing"],
              });
            if (action === "language") window.languages.push(payload.locale);
            if (action === "pick")
              send("picked", { result: "selected", selection: entry });
          },
        };
      }, book);
    await page.goto(url);
    const menu = page.locator("main select");
    const title = page.locator("main h1");
    await title.waitFor();
    assert.equal(await menu.inputValue(), embedded ? "ko" : "en");
    assert.deepEqual(await menu.locator("option").allTextContents(), [
      "한국어",
      "English",
      "日本語",
      "繁體中文",
    ]);
    const initial = requests;
    for (const [value, label, heading, width] of [
      ["ja", "言語を変更", "みんなのおすすめ", 320],
      ["zh-TW", "切換語言", "鄰居推薦", 375],
      ["en", "Change language", "Neighbors’ picks", 402],
      ["ko", "언어 변경", "이웃의 책 추천", 430],
    ]) {
      await page.setViewportSize({ width, height: 740 });
      await menu.selectOption(value);
      await page
        .locator('html[lang="' + value + '"] main[data-locale="' + value + '"]')
        .waitFor();
      assert.equal(await title.innerText(), heading);
      assert.equal(await menu.getAttribute("aria-label"), label);
      assert.equal(page.url(), url);
      assert.equal(requests, initial);
      const rect = await menu.boundingBox();
      assert(
        rect.width >= 44 && rect.height >= 44 && rect.x + rect.width <= width,
      );
      assert(
        await menu.evaluate((el) => {
          const art =
            el.parentElement.previousElementSibling.getBoundingClientRect();
          const bounds = el.getBoundingClientRect();
          return (
            art.right <= bounds.left + 0.1 &&
            document.elementFromPoint(bounds.x + 22, bounds.y + 22) === el &&
            document.documentElement.scrollWidth <= window.innerWidth
          );
        }),
      );
      if (process.env.VILLAGE_TEST_SHOTS && embedded)
        await page.screenshot({
          path: process.env.VILLAGE_TEST_SHOTS + "/" + value + ".png",
        });
    }
    if (embedded) {
      assert.deepEqual(await page.evaluate(() => window.languages), [
        "ja",
        "zh-TW",
        "en",
        "ko",
      ]);
      await page.locator("header button").click();
      const reason = page.locator("main textarea");
      await reason.fill("읽는 동안 마음에 남았어요.");
      await menu.selectOption("ja");
      assert.equal(await reason.inputValue(), "읽는 동안 마음에 남았어요.");
      assert.equal(await title.innerText(), "本をすすめる");
    } else {
      await page.reload();
      await title.waitFor();
      assert.equal(await menu.inputValue(), "ko");
      assert.equal(await page.locator("main button").count(), 0);
    }
    assert.deepEqual(errors, []);
    await page.close();
    console.log(
      embedded
        ? "WebView language and draft passed"
        : "Browser language and persistence passed",
    );
  }
} finally {
  await browser.close();
}
