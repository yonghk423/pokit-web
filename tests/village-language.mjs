import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const url =
  (process.env.VILLAGE_TEST_ORIGIN ?? "http://localhost:3107") + "/app/village?room=cafe";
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
    const menu = page.locator(".village-language select");
    const title = page.locator("#village-room");
    await menu.waitFor();
    assert.equal(await menu.inputValue(), embedded ? "ko" : "en");
    const scene = page.locator(".compact-scene");
    await scene.locator(".compact-interior").waitFor();
    for (const reducedMotion of ["no-preference", "reduce"]) {
      await page.emulateMedia({ reducedMotion });
      const paused = reducedMotion === "reduce";
      await page.locator(`.compact-scene[data-paused="${paused}"]`).waitFor();
      const running = await scene.evaluate(node => node.getAnimations({ subtree: true })
        .filter(animation => animation.playState === "running")
        .map(animation => animation.animationName));
      if (paused) assert.deepEqual(running, []);
      else for (const name of ["ink-steam", "cafe-sway", "cafe-tail"]) assert(running.includes(name), name);
      assert.equal(await scene.locator(".room-print").count(), 2);
    }
    assert.deepEqual(await menu.locator("option").allTextContents(), [
      "한국어",
      "English",
      "日本語",
      "繁體中文",
    ]);
    const initial = requests;
    for (const [value, label, heading, width, all] of [
      ["ja", "言語を変更", "読書コミュニティ", 320, "すべて"],
      ["zh-TW", "切換語言", "閱讀社群", 375, "全部"],
      ["en", "Change language", "Reading community", 402, "All"],
      ["ko", "언어 변경", "독서 커뮤니티", 430, "전체"],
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
          const bounds = el.getBoundingClientRect();
          return (
            document.elementFromPoint(bounds.x + 22, bounds.y + 22) === el &&
            document.documentElement.scrollWidth <= window.innerWidth
          );
        }),
      );
      if (embedded) {
        const header = page.locator("main header");
        assert.equal(await header.locator("nav [aria-current]").innerText(), all);
        for (const w of [320, 345, 360, 375, 386, 390, 402, 430]) {
          await page.setViewportSize({ width: w, height: 740 });
          await page.evaluate(() => document.fonts.ready);
          const row = await header.evaluate((el) => {
            const rects = Array.from(el.querySelectorAll("button"), (b) =>
              b.getBoundingClientRect(),
            );
            return {
              count: rects.length,
              aligned: rects.every(
                (r, i) =>
                  r.y === rects[0].y &&
                  r.width >= 44 &&
                  r.height >= 44 &&
                  (!i || rects[i - 1].right <= r.left),
              ),
              contained: rects.every(r => r.left >= 0 && r.right <= window.innerWidth),
            };
          });
          assert.equal(row.count, 4);
          assert(
            row.aligned && row.contained,
            value + " " + w + "px " + JSON.stringify(row),
          );
        }
        await page.setViewportSize({ width, height: 740 });
        if (process.env.VILLAGE_TEST_SHOTS)
          await page.screenshot({
            path: process.env.VILLAGE_TEST_SHOTS + "/" + value + ".png",
          });
      }
    }
    if (embedded) {
      assert.deepEqual(await page.evaluate(() => window.languages), [
        "ja",
        "zh-TW",
        "en",
        "ko",
      ]);
      await page.getByRole("button", { name: "책 추천하기" }).click();
      const reason = page.locator("main textarea");
      await reason.fill("읽는 동안 마음에 남았어요.");
      assert.equal(await page.locator("header nav").count(), 0);
      await menu.selectOption("ja");
      assert.equal(await reason.inputValue(), "읽는 동안 마음에 남았어요.");
      assert.equal(await page.locator("main h1").innerText(), "本をすすめる");
    } else {
      await page.reload();
      await menu.waitFor();
      assert.equal(await menu.inputValue(), "ko");
      assert.equal(await page.locator("main .village-picks, main .room-write").count(), 0);
      assert.equal(await title.innerText(), "독서 커뮤니티");
    }
    assert.deepEqual(errors, []);
    await page.close();
    console.log(
      embedded
        ? "WebView language and editor passed"
        : "Browser language and persistence passed",
    );
  }
} finally {
  await browser.close();
}
