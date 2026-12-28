// Run against a local Next server with a simulated native bridge.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { webkit } from "playwright";

const base = new URL(process.argv[2] ?? "http://localhost:3107");
assert(["localhost", "127.0.0.1"].includes(base.hostname));
const entry = JSON.parse(
  readFileSync(new URL("./village.contract.json", import.meta.url)),
).save.payload;
const logos = Object.fromEntries(["google", "apple"].map(provider => {
  const file = new URL(`../src/assets/daylight/${provider}.webp`, import.meta.url);
  return [provider, "data:image/webp;base64," + readFileSync(file, "base64")];
}));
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
    if (["/api/library-catalog/ko", "/api/library-catalog/en"].includes(url.pathname)) {
      const lang = url.pathname.split("/").pop();
      assert.equal(await req.headerValue("cookie"), null);
      return route.fulfill({ json: {
        messages: JSON.parse(readFileSync(new URL(`../src/i18n/messages/${lang}/library.json`, import.meta.url))),
        chart: null, shelves: [], groups: [],
      } });
    }
    if (url.pathname === "/api/library-books") return route.fulfill({ json: { items: [] } });
    if (url.pathname === "/api/pokitstory-books") {
      assert.equal(req.method(), "GET");
      const book = { ...entry.book, coverUrl: "", publisher: "", pubDate: "", description: "책 소개" };
      return route.fulfill({ json: { items: [book], totalPages: 1 } });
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
    window.nativeBack = () => reply("back", crypto.randomUUID(), {});
    window.resumeVillage = () => reply("resume", crypto.randomUUID(), { locale: "ko" });
    window.ReactNativeWebView = {
      postMessage(raw) {
        const msg = JSON.parse(raw);
        const action = msg.type.split(".")[2];
        if (action === "ready") {
          if (started) return;
          started = true;
          const identity = location.search === "?legacy=1"
            ? { code: "guest", features: ["support", "draft", "renew", "reveal", "editing", "language"] }
            : {
                ...(location.search === "?legacy=social" ? { code: "guest" } : { guest: true }),
                features: location.search === "?restore=failed"
                  ? ["support", "language"]
                  : ["social", "language", "authAck"],
              };
          window.revealSkeleton = msg.payload.skeleton;
          window.connectGuest = () => reply("init", msg.requestId, {
            ...identity,
            locale: "ko",
          });
          return;
        }
        if (msg.viewId !== viewId) throw Error("Mismatched native view");
        window.events.push(action);
        if (action === "language") window.shopLanguage = msg.payload.locale;
        if (action === "backResult") window.backResults = [...(window.backResults ?? []), msg.payload.result];
        if (action === "login") {
          window.provider = msg.payload.provider;
          reply("authPending", msg.requestId, {});
          reply("authResult", msg.requestId, { result: window.authResult ?? "cancelled" });
        }
      },
    };
  });
  // Compare the entire WebView with the native safe area, including the first paint.
  const checkPaper = async () => {
    const paper = "rgb(250, 247, 239)";
    const layers = await page.evaluate(() => {
      const scene = document.querySelector(".compact-scene");
      return {
        backgrounds: [document.documentElement, document.body, document.querySelector("main"), scene]
          .map(el => getComputedStyle(el).backgroundColor),
        grain: [document.body, scene].map(el => getComputedStyle(el, "::before").display),
      };
    });
    assert.deepEqual(layers.backgrounds, [paper, paper, paper, paper]);
    assert.deepEqual(layers.grain, ["none", "none"]);
  };
  for (const suffix of ["", "?legacy=1", "?legacy=social", "?restore=failed"]) {
    const updateRequired = suffix === "?legacy=1";
    calls.length = 0;
    const response = await page.goto(base.origin + "/app/village" + suffix, {
      waitUntil: "domcontentloaded",
      timeout: 45000,
    });
    const html = await response.text();
    assert.match(html, /class="street-world"/);
    assert.doesNotMatch(html, /class="(?:village-placeholder|sky-title)"/);
    const opening = page.locator('main[data-surface="connecting"][data-room="cafe"] .compact-interior');
    await opening.waitFor();
    assert.equal(await page.evaluate(() => window.revealSkeleton), true);
    assert.equal(await page.locator("main .sky-title").count(), 0);
    assert.equal(await page.locator("main .library-search-slip, main .library-chart-sheet").count(), 0);
    await checkPaper();
    const openingBounds = await opening.boundingBox();
    assert.equal(await page.locator(".compact-scene").getAttribute("data-paused"), "true");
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
    assert.equal(
      await page.locator("main footer, main form").count(),
      0,
    );
    await checkPaper();
    const scene = page.locator(".compact-scene");
    await scene.locator(".compact-interior").waitFor();
    assert.deepEqual(await scene.locator(".compact-interior").boundingBox(), openingBounds);
    assert.equal(await scene.locator(".sky-title").count(), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    const room = (name) => page.getByRole("button", { name, exact: true });
    const theme = scene.locator(".sky-controls > button");
    assert.equal(await theme.count(), 1);
    const tail = scene.locator(".cafe-tail");
    await page.locator('.compact-scene[data-paused="false"]').waitFor();
    assert.equal(await tail.evaluate(node => getComputedStyle(node).animationName), "cafe-tail");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.locator('.compact-scene[data-paused="true"]').waitFor();
    assert.equal(await tail.evaluate(node => getComputedStyle(node).animationName), "none");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.locator('.compact-scene[data-paused="false"]').waitFor();
    for (const label of ["밤으로 전환", "낮으로 전환"]) {
      assert.equal(await theme.getAttribute("aria-label"), label);
      await theme.click();
      if (label === "밤으로 전환") {
        const layers = await page.locator("html, body, main, .compact-scene").evaluateAll(nodes =>
          nodes.map(node => getComputedStyle(node).backgroundColor),
        );
        assert.deepEqual(layers, Array(4).fill("rgb(21, 18, 14)"));
      } else {
        await checkPaper();
      }
    }
    await page.locator("#room-reviews").waitFor();
    const heading = page.getByRole("heading", { name: "독서 커뮤니티", exact: true });
    const shop = page.locator(".room-masthead button.button-pill.room-shop");
    const login = page.getByRole("button", { name: "로그인", exact: true });
    await heading.waitFor();
    const update = page.locator("#village-login-update");
    assert.equal(await login.isDisabled(), updateRequired);
    assert.equal(await update.count(), updateRequired ? 1 : 0);
    if (updateRequired) {
      assert.match(await update.innerText(), /App Store에서 Daylight를 업데이트/);
      assert.equal(await page.getByRole("button", { name: "다시 시도" }).count(), 0);
    }
    assert.equal(await shop.innerText(), "서점");
    assert.equal(await page.locator(".reading-desk nav, .room-masthead [aria-current], .room-home").count(), 0);
    for (const width of [320, 390, 768, 1440, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await page.locator(width < 960 ? ".cafe-alcove" : "main[data-sky]").waitFor();
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      const [title, button] = await Promise.all([heading.boundingBox(), shop.boundingBox()]);
      assert(title.x + title.width <= button.x && button.height >= 44);
      assert(Math.abs(title.y + title.height / 2 - button.y - button.height / 2) < 1);
      if (width < 960) {
        const [locale, night, signIn, left, center, right] = await Promise.all([
          page.locator(".village-language").boundingBox(), theme.boundingBox(), login.boundingBox(),
          page.locator(".compact-interior .room-print").first().boundingBox(),
          page.locator(".cafe-alcove").boundingBox(),
          page.locator(".compact-interior .room-print").last().boundingBox(),
        ]);
        assert(locale.x + locale.width <= night.x && night.x + night.width <= signIn.x);
        assert(Math.abs(night.y - signIn.y) < 1 && signIn.x + signIn.width >= width - 33);
        assert(Math.abs(left.x + left.width - center.x) < 1 && Math.abs(center.x + center.width - right.x) < 1);
        assert(Math.abs(left.height - center.height) < 1 && Math.abs(right.height - center.height) < 1);
        assert(center.y >= signIn.y + signIn.height && center.y + center.height <= button.y);
      }
    }
    assert.equal(await page.locator(".reading-desk .book-rail, .room-rail-header").count(), 0);
    await room("서점").click();
    const search = page.getByRole("searchbox", { name: "제목·저자 검색" });
    await search.waitFor();
    await page.getByRole("heading", { name: "서점", exact: true }).waitFor();
    assert.equal(await page.locator("main.library-page[data-bookshop]").count(), 1);
    assert.equal(await page.evaluate(() => window.events.includes("close")), false);
    assert.equal(page.url(), base.origin + "/app/village" + suffix);
    if (!suffix) {
      const language = page.locator(".library-village-return select");
      await language.selectOption("en");
      await page.locator('main[data-locale="en"] #library-search').waitFor();
      assert.equal(await page.evaluate(() => window.shopLanguage), "en");
      await page.getByRole("heading", { name: "Bookshop", exact: true }).waitFor();
      // Returning from another tab must keep Village's own selection.
      await page.evaluate(() => window.resumeVillage());
      await room("Reading community").click();
      await room("Bookshop").click();
      await page.getByRole("heading", { name: "Bookshop", exact: true }).waitFor();
      assert.equal(await language.inputValue(), "en");
      assert.deepEqual(await page.evaluate(() => window.events.filter(e => e === "language")), ["language"]);
      await language.selectOption("ko");
      await search.waitFor();
      assert.equal(await page.evaluate(() => window.shopLanguage), "ko");
    }
    await search.fill(entry.book.title);
    await search.press("Enter");
    await page.locator("button .library-result-title").filter({ hasText: entry.book.title }).click();
    await page.getByRole("dialog").waitFor();
    await page.evaluate(() => window.nativeBack());
    await page.getByRole("dialog").waitFor({ state: "detached" });
    assert.equal(await search.inputValue(), entry.book.title);
    if (updateRequired) await page.evaluate(() => window.nativeBack());
    else await room("독서 커뮤니티").click();
    await heading.waitFor();
    assert.deepEqual(await page.evaluate(() => window.backResults), updateRequired ? ["handled", "handled"] : ["handled"]);
    assert.equal(await page.evaluate(() => window.events.includes("close")), false);
    assert.equal(await page.getByRole("searchbox").count(), 0);
    assert.equal(await page.locator("main").getAttribute("data-room"), "cafe");
    assert.equal(await room("같이 읽기").count(), 0);
    await page.locator(".room-filter select").selectOption({ index: 1 });
    await page.locator(".room-reading").waitFor();
    assert.equal(await page.locator("main").getAttribute("data-room"), "cafe");
    assert.equal(await room("리뷰 듣기").count(), 0);
    assert.equal(await room("같이 읽기 링크 복사").count(), 0);
    await page.locator("article .post-text-tools").first().waitFor();
    assert.equal(await page.locator("main audio, main [role=timer]").count(), 0);
    assert.equal(await room("15분 같이 읽기").count(), 0);
    assert.equal(await page.getByRole("combobox", { name: "배경음악" }).count(), 0);
    await room("모든 리뷰").click();
    await page.locator(".room-reading").waitFor({ state: "detached" });
    assert.equal(page.url(), base.origin + "/app/village" + suffix);
    for (const src of Object.values(logos)) assert.ok(html.includes(src));
    if (!updateRequired) await login.click();
    for (const width of [320, 390, 1440, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await page.locator(width < 960 ? ".cafe-alcove" : "main[data-sky]").waitFor();
      for (const provider of ["google", "apple"]) {
        const logo = page.locator(`[data-provider="${provider}"] img`);
        await logo.waitFor();
        await logo.evaluate(img => img.decode());
        assert.equal(await logo.getAttribute("alt"), "");
        assert.equal(await logo.getAttribute("src"), logos[provider]);
        assert.equal(await logo.getAttribute("decoding"), "sync");
        const box = await logo.boundingBox();
        assert(box.width >= 16 && box.height >= 16 && box.x >= 0 && box.x + box.width <= width);
      }
    }
    await theme.click();
    const apple = page.locator('[data-provider="apple"] img');
    await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-provider="apple"] img')).filter.includes("invert"));
    await theme.click();
    await page.locator('.village-sky[data-night="false"]').waitFor();
    assert.equal(await apple.evaluate(img => getComputedStyle(img).filter), "none");
    const options = await page.locator(".village-provider-row").boundingBox();
    const art = await page.locator(".cafe-alcove").boundingBox();
    if (updateRequired) {
      const notice = await update.boundingBox();
      assert(art.y + art.height <= notice.y && notice.y + notice.height <= options.y);
    } else {
      assert(options.y + options.height <= art.y);
    }
    for (const provider of ["google", "apple"]) {
      const button = page.locator('[data-provider="' + provider + '"]');
      assert.equal(await button.isDisabled(), updateRequired);
      if (updateRequired) {
        assert.equal(await button.getAttribute("aria-describedby"), "village-login-update");
        await button.evaluate(el => el.click());
        assert.equal(await page.evaluate(() => window.events.includes("login")), false);
      } else {
        await button.click();
        assert.equal(await page.evaluate(() => window.provider), provider);
      }
    }
    assert.equal(await page.getByText(/로그인을 완료하지 못했어요/).count(), 0);
    if (suffix === "?restore=failed") {
      await page.evaluate(() => { window.authResult = "failed"; });
      await page.locator('[data-provider="google"]').click();
      await page.getByText(/로그인을 완료하지 못했어요/).waitFor();
      await Promise.all([
        page.waitForEvent("domcontentloaded"),
        page.getByRole("button", { name: "다시 시도" }).click(),
      ]);
      await page.waitForFunction(() => !!window.connectGuest);
      assert.deepEqual(errors, []);
      continue;
    }
    assert.deepEqual(calls, [
      ["GET", "/api/library-notes/v1/posts", false, false],
    ]);
    assert.deepEqual(errors, []);
  }
  console.log(
    "WebKit guest handshake, inline bookshop search, preview, return and native login checks passed",
  );
} finally {
  await browser.close();
}
