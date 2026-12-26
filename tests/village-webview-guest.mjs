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
    if (url.pathname === "/api/pokitstory-books") {
      assert.equal(req.method(), "GET");
      return route.fulfill({
        json: { items: [{ ...entry.book, description: "책 소개" }] },
      });
    }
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
          window.revealSquare = msg.payload.skeleton;
          window.connectGuest = () => reply("init", msg.requestId, {
            ...identity,
            locale: "ko",
            features: ["social", "language", "authAck"],
          });
          return;
        }
        if (msg.viewId !== viewId) throw Error("Mismatched native view");
        window.events.push(action);
        if (action === "close") window.destination = msg.payload;
        if (action === "login") {
          window.provider = msg.payload.provider;
          reply("authPending", msg.requestId, {});
          reply("authResult", msg.requestId, { result: "cancelled" });
        }
      },
    };
  });
  // Compare the entire WebView with the native safe area, including the first paint.
  const checkPaper = async () => {
    const paper = "rgb(250, 247, 239)";
    const layers = await page.evaluate(() => {
      const scene = document.querySelector(".webview-scene");
      return {
        backgrounds: [document.documentElement, document.body, document.querySelector("main"), scene]
          .map(el => getComputedStyle(el).backgroundColor),
        grain: [document.body, scene].map(el => getComputedStyle(el, "::before").display),
      };
    });
    assert.deepEqual(layers.backgrounds, [paper, paper, paper, paper]);
    assert.deepEqual(layers.grain, ["none", "none"]);
  };
  for (const suffix of ["", "?legacy=1"]) {
    calls.length = 0;
    const response = await page.goto(base.origin + "/app/village" + suffix, {
      waitUntil: "domcontentloaded",
      timeout: 45000,
    });
    assert.match(await response.text(), /class="street-world"/);
    const opening = page.locator('main[data-surface="connecting"] .street-world');
    await opening.waitFor();
    assert.equal(await page.evaluate(() => window.revealSquare), true);
    assert.equal(await page.locator("main .sky-title").textContent(), "Book Village");
    assert.equal(await page.locator("main header, main article").count(), 0);
    await checkPaper();
    const openingBounds = await opening.boundingBox();
    await page.evaluate(() => window.connectGuest());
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
    assert.equal(await page.locator("main footer, main form").count(), 0);
    await checkPaper();
    const scene = page.locator(".webview-scene");
    await scene.locator(".street-world").waitFor();
    assert.deepEqual(await scene.locator(".street-world").boundingBox(), openingBounds);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    const room = (name) => page.getByRole("button", { name, exact: true });
    const theme = scene.locator(".sky-controls button").first();
    for (const label of ["밤으로 전환", "낮으로 전환"]) {
      assert.equal(await theme.getAttribute("aria-label"), label);
      assert((await theme.boundingBox()).x < (await room("움직임 멈추기").boundingBox()).x);
      await theme.click();
      if (label === "밤으로 전환") {
        const layers = await page.locator("html, body, main, .webview-scene").evaluateAll(nodes =>
          nodes.map(node => getComputedStyle(node).backgroundColor),
        );
        assert.deepEqual(layers, Array(4).fill("rgb(21, 18, 14)"));
      } else {
        await checkPaper();
      }
    }
    await room("움직임 멈추기").click();
    assert.equal(await scene.getAttribute("data-paused"), "true");
    await room("독서 커뮤니티").click();
    await page.locator("#room-reviews").waitFor();
    assert.equal(await page.locator(".reading-desk .book-rail, .room-rail-header").count(), 0);
    await room("서점").click();
    assert.deepEqual(await page.evaluate(() => window.destination), { library: "browse" });
    assert.equal(await page.getByRole("searchbox").count(), 0);
    assert.equal(await page.locator("main").getAttribute("data-room"), "cafe");
    await room("마을").click();
    await page.locator(".book-rail .room-cover").first().click();
    await page.locator(".room-reading").waitFor();
    assert.equal(await page.locator("main").getAttribute("data-room"), "cafe");
    await room("리뷰 듣기").waitFor();
    assert.equal(await page.locator("main audio, main [role=timer]").count(), 0);
    assert.equal(await room("15분 같이 읽기").count(), 0);
    assert.equal(await page.getByRole("combobox", { name: "배경음악" }).count(), 0);
    await room("마을").click();
    assert.equal(page.url(), base.origin + "/app/village" + suffix);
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
