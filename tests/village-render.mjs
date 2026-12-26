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
async function snap(p, name) {
  if (shots)
    await p.screenshot({
      path: shots + "/" + name + ".png",
      animations: "disabled",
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
        animations: "disabled",
      });
  }
}
async function website() {
  const p = await open("ja-JP");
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
  await p.locator("main[data-guest] .guest-windows").waitFor();
  const paper = "rgb(250, 247, 239)";
  assert.deepEqual(
    await p.locator("html, body, .village-sky").evaluateAll(layers =>
      layers.map(el => getComputedStyle(el).backgroundColor),
    ),
    [paper, paper, paper],
  );
  await p.getByRole("link", { name: "서점 둘러보기" }).waitFor();
  await p.getByRole("link", { name: "독서 커뮤니티 들어가기" }).waitFor();
  assert.equal(await p.locator("main form, main footer").count(), 0);
  const theme = p.locator(".sky-controls button").first();
  for (const label of ["밤으로 전환", "낮으로 전환"]) {
    assert.equal(await theme.getAttribute("aria-label"), label);
    assert((await theme.boundingBox()).x < 100);
    await theme.click();
  }
  assert.equal(
    await p.locator('main [aria-current="page"]').innerText(),
    "Village",
  );
  await responsive(p, 'main [role="navigation"]', "village-header");
  await p.getByRole("link", { name: "독서 커뮤니티 들어가기" }).click();
  await p.locator("#room-reviews").waitFor();
  await p.locator(".room-hint").waitFor();
  assert.equal(await p.locator(".reading-desk .book-rail, .room-rail-header").count(), 0);
  await p.getByRole("link", { name: "Daylight Library" }).click();
  await p.waitForURL(base + "/ko/app/library");
  await p.locator("body > header").waitFor();
  await p.locator(".library-page[data-sky] .library-chart-rail").waitFor();
  await responsive(p, "body > header", "library-header");
  await p.setViewportSize({ width: 390, height: 844 });
  const libraryScene = p.locator(".library-page .webview-scene");
  await libraryScene.waitFor();
  assert.equal(await libraryScene.evaluate(el => getComputedStyle(el).backgroundColor), paper);
  await p.getByRole("link", { name: "독서 커뮤니티 들어가기" }).waitFor();
  assert.equal(await p.locator(".library-search-slip").count(), 0);
  await p.setViewportSize({ width: 1440, height: 844 });
  await nav.nth(1).click();
  await p.waitForURL(base + "/app/village");
  await p.getByRole("link", { name: "Daylight", exact: true }).click();
  await p.waitForURL(base + "/ko/app");
  await responsive(p, "body > header", "app-header");
  await p.goto(base + "/ko/app/library?pokit_app=1", {
    waitUntil: "domcontentloaded",
  });
  await p.locator("body > header").waitFor();
  // Wait for the hydrated WebView header to remove the server-rendered links.
  await nav.first().waitFor({ state: "detached" });
  assert.equal(await nav.count(), 0);
  await p.locator('main[data-webview="library"] .webview-interior').waitFor();
  assert.equal(await p.locator(".room-print").count(), 2);
  await p.locator("#library-search").waitFor();
  const libraryTheme = p.locator(".webview-scene .sky-controls button").first();
  const paperLayers = () => p.locator("html, body, body > header, main, .webview-scene, .library-search")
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
  assert.equal(await p.locator("[data-webview-finder] form").evaluate(form =>
    getComputedStyle(form.parentElement).borderImageSource), "none");
  assert.equal(await p.locator("#library-charts").evaluate(el => getComputedStyle(el).borderImageSource), "none");
  for (const width of [320, 390, 1024]) {
    await p.setViewportSize({ width, height: 844 });
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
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
  assert.match(html, /class="street-world"/);
  const main = p.locator("main");
  await main.locator(".room-loading").waitFor();
  assert.equal(await main.getAttribute("aria-busy"), "true");
  assert.equal(await main.locator("button:not([inert] *), article, header").count(), 0);
  assert.equal(await main.locator(".header-app-cta").count(), native ? 0 : 3);
  assert.equal(await main.locator('[role="status"]').innerText(), "추천을 불러오는 중");
  assert.equal(await main.locator(".sky-title").textContent(), "Book Village");
  const street = main.locator(".webview-scene .street-world");
  await street.waitFor();
  const bounds = await street.boundingBox();
  assert.ok(bounds?.height > 0);
  assert.equal(await main.locator(".webview-scene").evaluate(el =>
    getComputedStyle(el).color), "rgb(21, 18, 14)");
  await snap(p, native ? "app-loading" : "web-loading");
  release();
  await main.locator("article").waitFor();
  const fonts = await main.locator(":scope > nav button, article p, article time").evaluateAll(
    (elements) => elements.map((el) => getComputedStyle(el).fontFamily),
  );
  if (native) {
    for (const font of fonts) assert.match(font, /^"?VillageUI/);
  } else {
    const body = main.locator("article p[dir]").first();
    assert(await body.evaluate(el => {
      const style = getComputedStyle(el);
      return parseFloat(style.fontSize) >= 17 && parseFloat(style.lineHeight) >= 28;
    }));
    assert((await body.boundingBox()).y < (await main.locator("article button[aria-haspopup=dialog]").first().boundingBox()).y);
  }
  const picker = main.getByRole("combobox", { name: "언어 변경" });
  assert.equal(await picker.count(), 1);
  if (native) {
    const name = await main.getByText("Leaf", { exact: true }).boundingBox();
    const globe = await picker.boundingBox();
    const rename = await main.getByRole("button", { name: "닉네임 변경" }).boundingBox();
    const gap = globe.x - name.x - name.width;
    assert(gap >= 0 && gap <= 8 && globe.y <= name.y);
    assert(globe.width >= 44 && globe.height >= 44 && globe.x + globe.width <= rename.x);
  }
  if (native) {
    // A white layer or gradient over the native cream creates a seam at the safe area.
    const surfaces = await main.evaluate((el) =>
      [el, el.querySelector("article").parentElement].map((surface) => {
        const css = getComputedStyle(surface);
        return [css.backgroundColor, css.backgroundImage];
      }),
    );
    assert.deepEqual(surfaces, [["rgb(250, 247, 239)", "none"], ["rgba(0, 0, 0, 0)", "none"]]);
    await main.locator(".webview-scene .street-world").waitFor();
    assert.match(await main.locator("header h1").evaluate(el => getComputedStyle(el).fontFamily), /Georgia/);
    assert.deepEqual(await main.locator(".reading-desk nav button").allTextContents(), ["마을", "서점", "독서 커뮤니티"]);
  }
  assert.equal(await main.getAttribute("aria-busy"), "false");
  if (native) assert.equal((await street.boundingBox()).height, bounds.height);
  else {
    await main.locator(".webview-scene .webview-interior").waitFor();
    assert.equal(await main.getAttribute("data-surface"), "web");
    assert.equal(await main.getAttribute("data-room"), "cafe");
    assert.equal(await main.locator(".public-reviews article").count(), 1);
  }
  assert.deepEqual(calls, [native ? "POST session" : "GET posts"]);
  assert.equal(await main.locator("header button").count(), native ? 1 : 0);
  held = new Promise((r) => {
    release = r;
  });
  await main.locator(":scope > button").click();
  await p.locator('main[aria-busy="true"]').waitFor();
  assert.equal(await main.locator("article").count(), 1);
  release();
  await main.locator("article").nth(1).waitFor();
  assert.equal(calls[1], native ? "POST posts" : "GET posts");
  assert.equal(await main.getAttribute("aria-busy"), "false");
  if (!native) {
    for (const width of [390, 1440]) {
      await p.setViewportSize({ width, height: 844 });
      if (width === 1440) await p.locator("main[data-sky]").waitFor();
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
    assert.deepEqual(await main.locator(":scope > nav button").allTextContents(), ["전체", "내 추천", "북마크", "숨긴 글"]);
    await main.getByRole("button", { name: "내 추천", exact: true }).click();
    await p.locator('main[aria-busy="true"]').waitFor();
    assert.equal(await main.locator("article").count(), 0);
    release();
    await main.locator("article").waitFor();
    assert.equal(await main.locator(":scope > nav [aria-current]").innerText(), "내 추천");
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
}
async function sharedBook() {
  const p = await open("ko-KR");
  await p.route("**/api/library-notes/v1/posts", (r) =>
    r.fulfill({ json: { posts: [], hasMore: false, mode: "on" } }),
  );
  await p.route("**/api/pokitstory-books**", (r) =>
    r.fulfill({ json: { items: [{ ...book.entry.book, description: "눈이 내린다. ".repeat(22) + "마지막 문단." }] } }),
  );
  await p.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (url) => { window.sharedLink = url; } },
    });
  });
  const id = String(book.entry.book.itemId);
  const url = base + "/app/village?room=cafe&store=kr&book=" + id + "&page=2";
  await p.goto(url + "&until=" + (Date.now() + 600000), { waitUntil: "domcontentloaded" });
  await p.locator(".room-copy").getByText(/마지막 문단/).waitFor();
  for (const width of [390, 1440]) {
    await p.setViewportSize({ width, height: 844 });
    await p.waitForFunction((wide) => !!document.querySelector("main[data-sky]") === wide, width >= 960);
    assert.equal(await p.locator(".cafe-audio, main audio, main [role=timer]").count(), 0);
    assert.equal(await p.getByRole("button", { name: "15분 같이 읽기" }).count(), 0);
  }
  await p.getByRole("button", { name: "같이 읽기 링크 복사" }).click();
  assert.equal(await p.evaluate(() => window.sharedLink), url);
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
  await feed(false);
  await feed(true);
  await fallback();
  await sharedBook();
  await website();
  assert.deepEqual(errors, []);
  console.log("Village rendering passed");
} finally {
  await browser.close();
}
