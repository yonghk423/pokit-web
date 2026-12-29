// Run against an isolated next dev server. No real account, messages or AI calls.
import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
const base = new URL(process.argv[2] || "http://127.0.0.1:3198").origin;
assert(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
const sample = [
  ["달이", "『모순』 읽어 보신 분 계세요?", 1],
  ["반달", "저요! 어제 다 읽었어요.", 2],
  ["나무", "저도 이제 반쯤 읽었어요 ☕", 5],
  ["달이", "다 읽고 결말 얘기도 같이 해요!", 1],
];
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch();
  try {
    for (const [app, width, locale, guest] of [
      [false, 390, "ko"],
      [true, 390, "ko"],
      [false, 1440, "ko"],
      [true, 320, "en"],
      [false, 375, "ja", true],
      [false, 960, "zh-TW"],
    ]) {
      const page = await browser.newPage({
        locale,
        viewport: { width, height: 844 },
        isMobile: width < 600,
      });
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.setDefaultTimeout(12000);
      if (app)
        await page.addInitScript((locale) => {
          window.ReactNativeWebView = {
            postMessage(raw) {
              const m = JSON.parse(raw);
              if (m.type === "daylight.notes.ready.v1")
                window.dispatchEvent(
                  new MessageEvent("message", {
                    data: JSON.stringify({
                      type: "daylight.notes.init.v1",
                      viewId: crypto.randomUUID(),
                      requestId: m.requestId,
                      payload: {
                        locale,
                        code: "test",
                        features: ["social", "renew"],
                      },
                    }),
                  }),
                );
            },
          };
        }, locale);
      else if (!guest)
        await page
          .context()
          .addCookies([{ url: base, name: "village-login", value: "fixture" }]);
      let sent;
      let messages = sample.map(([name, text, pose], i) => ({
        name,
        text,
        pose,
        id: String(i + 1),
        mine: !guest && i === 2,
        guest: "D042",
        sent: new Date(2026, 11, 29, 8, 12 + i).toISOString(),
      }));
      await page.route("**/api/library-notes/v1/**", async (route) => {
        const req = route.request();
        if (req.url().endsWith("/live/messages")) {
          const body = req.postDataJSON();
          if (body.action === "send") {
            sent = body;
            messages.push({
              ...body,
              id: "5",
              mine: true,
              sent: new Date().toISOString(),
            });
          } else if (body.action === "remove")
            messages = messages.filter((m) => m.id !== body.id);
          return route.fulfill({ json: { messages } });
        }
        return route.fulfill({
          json: {
            mode: "on",
            posts: [],
            hasMore: false,
            ...(guest ? {} : { nickname: "나무", csrf: "fixture" }),
          },
        });
      });
      await page.goto(base + "/app/village" + (app ? "" : "?room=cafe"), {
        waitUntil: "domcontentloaded",
      });
      const tabs = page.locator(".bc-tabs button");
      await tabs.nth(1).click();
      const chat = page.locator(".bc-chat");
      await chat.waitFor();
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(260);
      const capture = async (tag) => {
        assert(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
        );
        const box = await chat.boundingBox();
        assert(
          box.x >= -1 &&
            box.y >= -1 &&
            box.x + box.width <= width + 1 &&
            box.y + box.height <= 845,
        );
        if (process.env.CAFE_REVIEW_DIR)
          await page.screenshot({
            path:
              process.env.CAFE_REVIEW_DIR +
              "/" +
              engine.name() +
              "-" +
              (app ? "app" : "web") +
              width +
              tag +
              ".png",
          });
      };
      if (width < 960) {
        await capture("mini");
        await chat.locator(".bc-toggle").click();
      }
      await chat.locator(".bc-bubble").first().waitFor();
      await capture("open");
      assert.equal(await tabs.count(), app ? 3 : 2);
      if (guest) {
        assert.equal(await chat.locator("input").count(), 0);
        await chat.locator(".bc-join").click();
        assert.equal(await chat.count(), 0);
      } else {
        const input = chat.locator("input");
        await input.fill("같이 읽고 있어요");
        await chat.locator("form button").first().click();
        await chat.locator(".bc-emojis button").first().click();
        await input.press("Enter");
        await chat.getByText("같이 읽고 있어요👋").waitFor();
        assert.equal(sent.share, false);
        assert(!("name" in sent));
        await chat.locator(".bc-by button").last().click();
        await chat.locator("dialog .bc-action").click();
        await chat
          .locator(".bc-chat-log")
          .getByText("같이 읽고 있어요👋")
          .waitFor({ state: "detached" });
        await chat.locator("header button").first().click();
        await chat.locator(".bc-toggle").click();
        await chat.locator(".bc-preview").waitFor();
        if (width < 960) {
          messages.push({ ...messages[0], text: "새 메시지", id: "6" });
          await page.evaluate(() => window.dispatchEvent(new Event("online")));
          await page.waitForTimeout(1150);
          assert.equal(await chat.locator(".bc-unread").count(), 0);
          await chat.locator(".bc-preview").click();
          await chat.getByText("새 메시지", { exact: true }).waitFor();
        }
        await tabs.nth(app ? 2 : 0).click();
        if (app) await page.locator(".bc-host").waitFor();
        assert.equal(await chat.count(), 0);
      }
      assert.deepEqual(errors, []);
      console.log(
        "PASS",
        engine.name(),
        width,
        locale,
        app ? "WebView" : "web",
      );
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
