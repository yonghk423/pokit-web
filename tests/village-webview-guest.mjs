// Run against a local Next server outside the operator-only localhost:3000 surface.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { webkit } from "playwright";

const base = new URL(process.argv[2] ?? "http://localhost:3107");
assert(["localhost", "127.0.0.1"].includes(base.hostname));
const entry = JSON.parse(
  readFileSync(new URL("./village.contract.json", import.meta.url)),
).save.payload;
const browser = await webkit.launch();
try {
  const page = await browser.newPage({
    locale: "ko-KR",
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  page.setDefaultTimeout(15000);
  const calls = [];
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page
    .context()
    .addCookies([{ url: base.origin, name: "village", value: "unused" }]);
  await page.route("**/*", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== base.origin) return route.abort();
    if (!url.pathname.startsWith("/api/")) return route.continue();
    calls.push([
      req.method(),
      url.pathname,
      !!(await req.headerValue("cookie")),
      !!req.headers()["x-village-csrf"],
    ]);
    if (!url.pathname.endsWith("/posts"))
      return route.fulfill({ status: 403, json: { error: "unavailable" } });
    const post = {
      id: "1",
      nickname: "소담",
      entry,
      reason: "공개 추천",
      likes: 1,
      createdAt: new Date().toISOString(),
    };
    return route.fulfill({
      json: { mode: "on", posts: [post], hasMore: false },
    });
  });
  await page.addInitScript(() => {
    const viewId = crypto.randomUUID();
    let started = false;
    window.events = [];
    const reply = (type, requestId, payload) => {
      const data = JSON.stringify({
        type: "daylight.notes." + type + ".v1",
        requestId,
        viewId,
        payload,
      });
      window.dispatchEvent(new MessageEvent("message", { data }));
    };
    window.ReactNativeWebView = {
      postMessage(raw) {
        const msg = JSON.parse(raw);
        const action = msg.type.split(".")[2];
        if (action === "ready") {
          if (started) return;
          started = true;
          const identity = location.search
            ? { code: "guest" }
            : { guest: true };
          reply("init", msg.requestId, {
            ...identity,
            locale: "ko",
            features: ["social", "language", "authAck"],
          });
          return;
        }
        if (msg.viewId !== viewId) throw Error("Mismatched native view");
        window.events.push(action);
        if (action === "login") {
          window.provider = msg.payload.provider;
          reply("authPending", msg.requestId, {});
          reply("authResult", msg.requestId, { result: "cancelled" });
        }
      },
    };
  });
  for (const suffix of ["", "?legacy=1"]) {
    calls.length = 0;
    await page.goto(base.origin + "/app/village" + suffix, {
      waitUntil: "domcontentloaded",
      timeout: 45000,
    });
    await page.waitForFunction(() =>
      window.events.some((e) => ["failed", "connected"].includes(e)),
    );
    assert.deepEqual(await page.evaluate(() => window.events), ["connected"]);
    await page.getByText("공개 추천", { exact: true }).waitFor();
    assert.equal(
      await page.locator("main").getAttribute("data-surface"),
      "app",
    );
    assert.equal(
      await page
        .getByRole("button", {
          name: /공감|북마크|내 추천|책 추천하기|숨긴 글/,
        })
        .count(),
      0,
    );
    assert.equal(
      await page.locator("main footer, main form, .reading-desk").count(),
      0,
    );
    await page.getByRole("button", { name: "로그인", exact: true }).click();
    for (const provider of ["google", "apple"]) {
      await page.locator('[data-provider="' + provider + '"]').click();
      assert.equal(await page.evaluate(() => window.provider), provider);
    }
    assert.deepEqual(calls, [
      ["GET", "/api/library-notes/v1/posts", false, false],
    ]);
    assert.deepEqual(errors, []);
  }
  console.log(
    "WebKit guest handshake, read-only feed and native login cancellation passed",
  );
} finally {
  await browser.close();
}
