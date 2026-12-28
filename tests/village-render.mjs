import assert from "node:assert/strict";
import { chromium } from "playwright";
import { readFileSync } from "node:fs";

const url = new URL(process.argv[2] || "http://localhost:3107");
assert(["localhost", "127.0.0.1"].includes(url.hostname));
const base = url.origin;
const shots = process.env.VILLAGE_SHOTS;
const cases = JSON.parse(
  readFileSync(new URL("./village.contract.json", import.meta.url)),
);
const book = {
  id: "1",
  nickname: "소담",
  reason: "눈 내리는 날, 첫 문장을 다시 읽고 싶어요.",
  entry: cases.save.payload,
  version: 1,
  createdAt: "2026-12-22T10:00:00Z",
  liked: false,
  mine: false,
  likes: 3,
};
const browser = await chromium.launch();
const errors = [];
async function open(locale = "en-US") {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    locale,
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("**/*", (route) => {
    const req = new URL(route.request().url());
    if (req.origin !== base || req.pathname.startsWith("/api/"))
      return route.abort();
    return route.continue();
  });
  return p;
}
// Use the page's reduced-motion preference for captures. Playwright's
// "disabled" option restarts paused CSS animations when restoring the page.
async function snap(p, name) {
  if (shots)
    await p.screenshot({
      path: shots + "/" + name + ".png",
    });
}
async function responsive(p, selector, label) {
  for (const width of [
    320, 360, 375, 380, 381, 390, 430, 460, 461, 480, 760, 761, 768, 1024, 1440,
  ]) {
    await p.setViewportSize({ width, height: 844 });
    await p.evaluate(() => document.fonts.ready);
    const { overflow, overlap, visible } = await p
      .locator(selector)
      .evaluate((el) => {
        const rects = Array.from(el.querySelectorAll("a,button"))
          .map((a) => a.getBoundingClientRect())
          .filter((r) => r.width);
        const overlap = rects.some((a, i) =>
          rects
            .slice(i + 1)
            .some(
              (b) =>
                a.x < b.right - 1 &&
                a.right > b.x + 1 &&
                a.y < b.bottom - 1 &&
                a.bottom > b.y + 1,
            ),
        );
        return {
          overflow: el.scrollWidth - el.clientWidth,
          overlap,
          visible: Array.from(el.querySelectorAll("a.header-app-cta")).filter(
            (a) => a.getBoundingClientRect().width > 0,
          ).length,
        };
      });
    if (overflow > 1 || overlap || visible !== 3)
      errors.push(
        label +
          " at " +
          width +
          "px " +
          JSON.stringify({ overflow, overlap, visible }),
      );
    if (shots && (width === 1440 || width === 320))
      await p.locator(selector).screenshot({
        path: shots + "/" + label + "-" + width + ".png",
      });
  }
}
// Public navigation and native actions differ. The illustrated rooms, reviews,
// search and shelves must use the same responsive layout at the same width.
async function layout(p, kind, host) {
  const result = [];
  for (const width of [960, 1440, 320, 390]) {
    await p.setViewportSize({ width, height: 844 });
    const wide = width >= 960;
    await p.locator(wide ? "main[data-sky]" : "main[data-compact]").waitFor();
    await p.evaluate(() => document.fonts.ready);
    assert.equal(await p.locator(".village-sky").count(), 1);
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width);
    assert.equal(await p.locator(".village-sky .room-print").count(), 2);
    if (kind === "village" && wide) {
      const overlaps = await p.evaluate(() => {
        const targets = Array.from(document.querySelectorAll(".room-reviews, .village-identity button, .village-site-links a"));
        return Array.from(document.querySelectorAll(".sky-sign, .room-print, .sky-controls")).some(art => {
          const a = art.getBoundingClientRect();
          return targets.some(target => {
            const b = target.getBoundingClientRect();
            return b.left < a.right && a.left < b.right && b.top < a.bottom && a.top < b.bottom;
          });
        });
      });
      assert.equal(overlaps, false, host + " header overlap at " + width);
    }
    if (kind === "library") {
      const header = p.locator("body > header");
      assert.equal(await header.locator('[role="group"]:visible').count(), wide ? 1 : 0);
      assert.equal(await header.locator('button[popovertarget]:visible').count(), !wide && host === "web" ? 1 : 0);
      assert.equal(await header.locator("select:visible").count(), !wide && host === "app" ? 1 : 0);
    }
    const selectors = kind === "library"
      ? ["body > header", ".library-main", ".library-finder", ".library-search", "#library-search", "#library-charts"]
      : [".reading-desk", ".room-masthead", ".room-shop", ".review-feed", ".village-post", ".village-reason", ".village-open-book"];
    const snapshot = await p.evaluate((selectors) => selectors.map(selector => {
      const el = document.querySelector(selector);
      if (!el) throw Error("Missing " + selector);
      const { display, position, fontFamily, fontSize, lineHeight, color, backgroundColor, width } = getComputedStyle(el);
      // Links and bridge actions have different native attributes but share presentation.
      const className = selector === ".room-shop" ? el.matches(".button-pill.room-shop") : el.className;
      return { selector, className, display, position, fontFamily, fontSize, lineHeight, color, backgroundColor, width };
    }), selectors);
    result.push({ width, snapshot });
    if (width !== 320) await snap(p, kind + "-" + host + "-" + width);
  }
  return result;
}

async function sceneMotion(p, expected) {
  const scene = p.locator(".village-sky");
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await p.locator('.village-sky[data-paused="false"]').waitFor();
  const running = () => scene.evaluate(node => node.getAnimations({ subtree: true })
    .filter(a => a.playState === "running" && a.animationName)
    .map(a => a.animationName));
  const names = await running();
  for (const name of expected) assert(names.includes(name), name);
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.locator('.village-sky[data-paused="true"]').waitFor();
  assert.deepEqual(await running(), []);
}

async function website() {
  const p = await open("ja-JP");
  p.setDefaultNavigationTimeout(45000);
  const books = Promise.withResolvers();
  // In development React can cancel the first chart request and restart it.
  const chart = "**/api/pokitstory-books?operation=chart**";
  await p.route(chart, async (route) => {
    await books.promise;
    await route.fulfill({ json: { items: [book.entry.book] } });
  });
  await p.route("**/api/library-notes/v1/posts", (r) =>
    r.fulfill({ json: { posts: [], hasMore: false, mode: "on" } }),
  );
  await p.goto(base + "/ko", { waitUntil: "domcontentloaded" });
  const nav = p.locator("body > header .header-app-cta");
  await nav.first().waitFor();
  assert.deepEqual(
    await nav.evaluateAll((els) => els.map((el) => el.getAttribute("href"))),
    ["/ko/app", "/app/village", "/ko/app/library"],
  );
  await responsive(p, "body > header", "site-header");
  await nav.nth(1).click();
  await p.waitForURL(base + "/app/village");
  await p.locator('main[data-room="square"]').waitFor();
  assert.equal(await p.locator("#village-room").innerText(), "마을");
  await p.locator(".guest-entry .village-intro").waitFor();
  assert.match(await p.locator(".guest-entry .village-intro").innerText(), /읽은 책의 감상을/);
  await p.locator(".guest-entry").getByRole("button", { name: "로그인", exact: true }).waitFor();
  await p.locator(".street-kiosk").waitFor();
  assert.deepEqual(await p.locator(".guest-heading h2").allTextContents(), ["서점", "커뮤니티"]);
  assert.equal(
    await p.locator('main [role="navigation"] [aria-current="page"]').innerText(),
    "Village",
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator(".compact-scene .street-air").waitFor();
  await sceneMotion(p, ["ink-breeze", "falling-leaf", "window-light"]);
  await responsive(p, 'main [role="navigation"]', "village-header");
  await p.locator("main[data-sky]").waitFor();
  await sceneMotion(p, ["ink-breeze", "window-light"]);
  assert.equal(await p.locator(".sky-title").count(), 0);
  await p.getByRole("link", { name: "서점 둘러보기" }).waitFor();
  const enter = p.getByRole("link", { name: "독서 커뮤니티 들어가기" });
  const beforeBooks = await enter.boundingBox();
  books.resolve();
  await p.locator(".guest-shelf").waitFor();
  await p.unroute(chart);
  assert.deepEqual(await enter.boundingBox(), beforeBooks, "The book list must not move the entrance");
  await enter.click();
  await p.locator("#room-reviews").waitFor();
  await p.locator(".room-hint").waitFor();
  assert.equal(await p.locator(".reading-desk .book-rail, .room-rail-header").count(), 0);
  await p.getByRole("link", { name: "Daylight Library" }).click();
  await p.waitForURL(base + "/ko/app/library");
  await p.locator("body > header").waitFor();
  await responsive(p, "body > header", "library-header");
  await p.locator("main[data-sky]").waitFor();
  await sceneMotion(p, ["window-drift", "lamp-swing", "window-light"]);
  await p.locator("#library-charts").waitFor({ timeout: 30000 });
  const libraryLayout = await layout(p, "library", "web");
  await nav.nth(1).click();
  await p.waitForURL(base + "/app/village");
  await p.getByRole("link", { name: "Daylight", exact: true }).click();
  await p.waitForURL(base + "/ko/app");
  await responsive(p, "body > header", "app-header");
  await p.goto(base + "/ko/app/library?pokit_app=1", {
    waitUntil: "domcontentloaded",
  });
  await p.locator("body > header").waitFor();
  // The WebView flag hides server-rendered links before hydration removes them.
  await nav.first().waitFor({ state: "hidden" });
  await nav.first().waitFor({ state: "detached" });
  assert.equal(await nav.count(), 0);
  await p.locator("#library-charts").waitFor({ timeout: 30000 });
  assert.deepEqual(await layout(p, "library", "app"), libraryLayout);
  await p.locator('main[data-compact="library"] .compact-interior').waitFor();
  assert.equal(await p.locator(".room-print").count(), 2);
  assert.equal(await p.locator("body > .village-sky, .library-village-return").count(), 0);
  await p.locator("#library-search").waitFor();
  const libraryTheme = p.locator(".compact-scene .sky-controls button").first();
  await sceneMotion(p, ["window-drift", "lamp-swing", "window-light"]);
  const paperLayers = () => p.locator("html, body, body > header, main, .compact-scene, .library-search")
    .evaluateAll(nodes => nodes.map(node => getComputedStyle(node).backgroundColor));
  const daylight = await paperLayers();
  await libraryTheme.click();
  const colors = await paperLayers();
  assert.equal(colors.length, 6);
  assert.deepEqual(colors.slice(0, 4), Array(4).fill(colors[4]));
  assert.notEqual(colors[4], daylight[4]);
  assert.notEqual(colors[5], daylight[5]);
  await libraryTheme.click();
  assert.deepEqual(await paperLayers(), daylight);
  await p.close();
  console.log(
    "Verified header destinations, locale, browser and Library WebView",
  );
}
async function feed(native) {
  const p = await open("ko-KR");
  if (native) {
    await p
      .context()
      .addCookies([{ url: base, name: "NEXT_LOCALE", value: "ja" }]);
    await p.addInitScript(() => {
      window.ReactNativeWebView = {
        postMessage(raw) {
          const { type, requestId, payload } = JSON.parse(raw);
          if (type === "daylight.notes.ready.v1" && payload.skeleton === true)
            window.dispatchEvent(
              new MessageEvent("message", {
                data: JSON.stringify({
                  type: "daylight.notes.init.v1",
                  requestId,
                  viewId: "visit",
                  payload: { code: "local-test", locale: "ko" },
                }),
              }),
            );
        },
      };
    });
  }
  let release;
  let held = new Promise((r) => {
    release = r;
  });
  const calls = [];
  await p.route("**/api/library-notes/v1/**", async (route) => {
    const req = route.request();
    calls.push(
      req.method() + " " + new URL(req.url()).pathname.split("/").pop(),
    );
    await held;
    await route.fulfill({
      json: {
        mode: "on",
        nickname: native ? "Leaf" : undefined,
        csrf: native ? "local-test" : undefined,
        hasMore: calls.length === 1,
        posts: [{ ...book, id: String(calls.length) }],
      },
    });
  });
  const resp = await p.goto(base + "/app/village" + (native ? "" : "?room=cafe"), {
    waitUntil: "domcontentloaded",
  });
  const html = await resp.text();
  assert.match(html, /aria-busy="true"/);
  assert.doesNotMatch(html, /class="(?:village-placeholder|library-chart-sheet village-sheet)"/);
  if (native) assert.match(html, /class="street-world"/);
  const main = p.locator("main");
  await p.locator('main[data-locale="ko"][aria-busy=true]').waitFor();
  assert.equal(await main.getAttribute("aria-busy"), "true");
  assert.equal(await main.locator("header,article,.library-chart-sheet,.village-village-title").count(), 0);
  assert.equal(await main.locator("button:not([inert] *)").count(), 0);
  assert.equal(await main.locator(".header-app-cta").count(), native ? 0 : 3);
  const loader = p.locator("[data-book-loading]");
  const bounds = await p.locator('[data-book-loading="fullscreen"]').boundingBox();
  assert.deepEqual(bounds, { x: 0, y: 0, ...p.viewportSize() });
  assert.equal(await loader.getAttribute("role"), "status");
  assert.equal(await loader.textContent(), "리뷰를 불러오는 중");
  assert.equal(await loader.locator('svg[aria-hidden="true"]').isVisible(), true);
  const loadingBook = loader.locator(".daylight-loader > svg:first-child");
  const meter = loader.locator(".daylight-meter");
  assert.equal((await loadingBook.boundingBox()).width, 96);
  assert.equal((await meter.boundingBox()).height, 6);
  assert.equal(await meter.evaluate(el => getComputedStyle(el).color), "rgb(21, 18, 14)");
  assert.equal(await loader.locator(".daylight-loader").getAttribute("data-phase"), "content");
  const percent = loader.locator(".daylight-percent");
  assert.equal(await percent.isVisible(), true);
  assert.equal(await percent.evaluate(el => getComputedStyle(el).counterReset), "daylight-progress 80");
  assert.equal(await main.locator(".room-hint").count(), 0);
  await p.evaluate(() => document.fonts.ready);
  const header = main.locator(native ? "header" : ".village-site-links");
  const illustration = main.locator(".compact-scene .compact-interior");
  const loadingBounds = await illustration.boundingBox();
  assert.ok(loadingBounds?.height > 0);
  if (native) {
    assert.equal(await main.locator(".sky-title").count(), 0);
    assert.equal(await main.getAttribute("data-room"), "cafe");
    assert.equal(await main.getAttribute("data-compact"), "village");
    assert.equal(await main.locator(".compact-scene").getAttribute("inert"), "");
  }
  await snap(p, native ? "app-loading" : "web-loading");
  release();
  await main.locator("article").waitFor();
  await loader.waitFor({ state: "detached" });
  assert.equal(await main.getAttribute("aria-busy"), "false");
  if (native) {
    await illustration.waitFor();
    assert.equal(await main.getAttribute("data-room"), "cafe");
    assert.equal(await main.locator(".sky-title").count(), 0);
    assert.equal(await main.locator(".room-masthead button.room-shop").innerText(), "서점");
    assert.equal(await main.locator(".room-home, .reading-desk nav").count(), 0);
    assert.equal(await main.locator("#village-room").innerText(), "독서 커뮤니티");
    assert.equal(await main.locator("header nav").getAttribute("aria-label"), "좋아하는 책을 마을 이웃과 나눠요");
    assert.equal(await main.locator(".compact-scene").getAttribute("inert"), null);
    assert.equal((await illustration.boundingBox()).height, loadingBounds.height);
  } else {
    assert.deepEqual(await illustration.boundingBox(), loadingBounds);
  }
  assert.deepEqual(calls, [native ? "POST session" : "GET posts"]);
  assert.deepEqual(await main.locator(".reading-desk button.room-write").allInnerTexts(), [
    native ? "책 추천하기" : "로그인 후 리뷰 쓰기",
  ]);
  assert.equal(await header.locator("nav button").count(), native ? 4 : 0);
  if (native) {
    assert.equal(await header.locator("[aria-current]").innerText(), "전체");
    await snap(p, "app-picks");
  } else {
    assert.equal(await main.getAttribute("data-room"), "cafe");
    assert.equal(await main.locator("#village-room").innerText(), "독서 커뮤니티");
    const shop = main.locator(".room-masthead a.room-shop");
    assert.equal(await shop.innerText(), "서점");
    assert.match(await shop.getAttribute("href"), /^\/ko\/app\/library\?village=/);
    assert.equal(await main.locator(".room-posts article").count(), 1);
  }
  for (const font of await main.locator(".village-reason, .village-byline, .room-shop, .room-heading").evaluateAll(
    (els) => els.map(el => getComputedStyle(el).fontFamily),
  )) assert.match(font, /VillageUI/);
  assert.equal(await main.getByRole("combobox", { name: "언어 변경" }).count(), 1);
  const feedLayout = await layout(p, "village", native ? "app" : "web");
  held = new Promise((r) => {
    release = r;
  });
  await main.locator(":scope > button").click();
  await p.locator('main[aria-busy="true"]').waitFor();
  assert.equal(await main.locator("article").count(), 1);
  assert.equal(await loader.isVisible(), true);
  release();
  await main.locator("article").nth(1).waitFor();
  assert.equal(calls[1], native ? "POST posts" : "GET posts");
  assert.equal(await main.getAttribute("aria-busy"), "false");
  if (!native) {
    await p.route("**/api/library-notes/v1/auth", route =>
      route.fulfill({ json: { providers: ["google", "apple"] } }),
    );
    const toolbar = main.locator(".room-review-list");
    assert.equal(await toolbar.locator("select").count(), 0);
    await toolbar.getByRole("button", { name: "로그인 후 리뷰 쓰기" }).click();
    await toolbar.locator('[data-provider="apple"]').waitFor();
    for (const width of [320, 390, 960, 1440, 1512, 1920]) {
      await p.setViewportSize({ width, height: 844 });
      await p.waitForFunction(w => !!document.querySelector("main[data-sky]") === (w >= 960), width);
      const fits = await toolbar.evaluate(row => {
        const bounds = row.getBoundingClientRect();
        const controls = Array.from(row.querySelectorAll("select, button"), el => el.getBoundingClientRect());
        return controls.length === 3 && controls.every((a, i) =>
          a.height >= 44 && a.left >= bounds.left - 1 && a.right <= bounds.right + 1 &&
          controls.slice(i + 1).every(b =>
            a.right + 7 <= b.left || b.right + 7 <= a.left || a.bottom < b.top || b.bottom < a.top,
          ),
        );
      });
      assert(fits, "review and sign-in controls must stay separated at " + width);
      const cards = main.locator(".review-feed > article");
      const [first, second] = await cards.evaluateAll((items) =>
        items.map(item => item.getBoundingClientRect().toJSON()),
      );
      assert.equal(first.left, second.left);
      assert(second.top >= first.bottom, 'Each review should occupy its own row');
    }
  }
  if (native) {
    held = new Promise((r) => {
      release = r;
    });
    assert.deepEqual(await main.locator("header nav button").allTextContents(), ["전체", "내 추천", "북마크", "숨긴 글"]);
    await main.getByRole("button", { name: "내 추천", exact: true }).click();
    await p.locator('main[aria-busy="true"]').waitFor();
    assert.equal(await main.locator("article").count(), 0);
    assert.equal(await loader.isVisible(), true);
    assert.equal(await main.locator(".room-hint").count(), 0);
    release();
    await main.locator("article").waitFor();
    assert.equal(await main.locator("header nav [aria-current]").innerText(), "내 추천");
    for (const label of ["이용 규칙과 개인정보", "차단한 독자", "내 공개 활동 삭제"]) {
      assert.equal(await main.getByText(label, { exact: true }).count(), 0);
    }
    await main.getByRole("button", { name: "닉네임 변경" }).click();
    const input = main.locator("#village-name");
    await input.fill("Daylight");
    assert.equal(await input.getAttribute("aria-invalid"), "true");
    assert.equal(await main.locator('label[for="village-name"]').innerText(), "이 닉네임은 사용할 수 없어요.");
    assert.doesNotMatch(await main.locator("form").innerText(), /추천 이유|링크/);
    await input.fill("새봄");
    assert.equal(await input.getAttribute("aria-invalid"), "false");
    assert.equal(await main.locator("form button[type=submit]").isEnabled(), true);
  }
  await p.close();
  console.log("Verified delayed feed, load more, app and browser isolation", {
    native,
  });
  return feedLayout;
}
async function sharedBook() {
  const p = await open("ko-KR");
  await p.route("**/api/library-notes/v1/posts", (r) =>
    r.fulfill({ json: { posts: [], hasMore: false, mode: "on" } }),
  );
  await p.route("**/api/pokitstory-books**", (r) =>
    r.fulfill({ json: { items: [{ ...book.entry.book, description: "눈이 내린다. ".repeat(22) + "마지막 문단." }] } }),
  );
  const id = String(book.entry.book.itemId);
  const url = base + "/app/village?room=cafe&store=kr&book=" + id + "&page=2";
  await p.goto(url + "&until=" + (Date.now() + 600000), { waitUntil: "domcontentloaded" });
  await p.locator(".room-copy").getByText(/마지막 문단/).waitFor();
  for (const width of [390, 1440]) {
    await p.setViewportSize({ width, height: 844 });
    await p.waitForFunction((wide) => !!document.querySelector("main[data-sky]") === wide, width >= 960);
    assert.equal(await p.locator(".cafe-audio, main audio, main [role=timer]").count(), 0);
    assert.equal(await p.getByRole("button", { name: /같이 읽기|리뷰 듣기/ }).count(), 0);
  }
  await p.close();
}
async function fallback() {
  for (const [locale, expected] of [
    ["ja-JP", "ja"],
    ["zh-HK", "zh-TW"],
    ["fr-FR", "en"],
  ]) {
    const p = await open(locale);
    await p.route("**/api/library-notes/v1/posts", (r) =>
      r.fulfill({ status: 503, json: { error: "failed" } }),
    );
    await p.goto(base + "/app/village", { waitUntil: "domcontentloaded" });
    await p.locator('main[aria-busy="false"] > button').waitFor();
    assert.equal(await p.locator("main").getAttribute("data-locale"), expected);
    assert.equal(await p.locator("main").getAttribute("aria-busy"), "false");
    await p.close();
  }
}
try {
  const webFeed = await feed(false);
  assert.deepEqual(await feed(true), webFeed);
  await fallback();
  await sharedBook();
  await website();
  assert.deepEqual(errors, []);
  console.log("Village rendering passed");
} finally {
  await browser.close();
}
