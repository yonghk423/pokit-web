// Local only. Uses the real Next routes and SDK with a loopback OAuth provider
// and the Village PostgreSQL fixture. No real accounts, keys or hosted writes.
import { createServer } from "node:http";
import { randomUUID, createHash } from "node:crypto";
import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { readFileSync } from "node:fs";

const site = "http://localhost:3107";
const api = site + "/api/library-notes/v1";
const pageURL = site + "/app/village";
const callback = api + "/auth/callback";
const fixture = "http://127.0.0.1:3117/ticket";
let identity = randomUUID();
const entry = JSON.parse(readFileSync(new URL("./village.contract.json", import.meta.url))).save.payload;
const ticket = async (doc) =>
  (
    await fetch(fixture, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identity, doc }),
    })
  ).json();
const auth = new Map();
const bytes = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");
const authToken = () =>
  [
    bytes({ alg: "HS256", typ: "JWT" }),
    bytes({ sub: identity, exp: Math.floor(Date.now() / 1000) + 3600 }),
    bytes("local"),
  ].join(".");
let jwt = authToken();
let provider;
let exchanges = 0;
let external = {};
const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1:56321");
  const send = (value, status = 200) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(value));
  };
  if (url.pathname === "/auth/v1/settings") return send({ external });
  if (url.pathname === "/auth/v1/authorize") {
    const q = url.searchParams;
    if (q.get("code_challenge_method") !== "s256" || q.get("redirect_to") !== callback)
      return send(null, 400);
    provider = q.get("provider");
    const code = randomUUID();
    auth.set(code, q.get("code_challenge"));
    res.writeHead(302, { Location: callback + "?code=" + code });
    res.end();
    return;
  }
  let raw = "";
  for await (const chunk of req) raw += chunk;
  const body = JSON.parse(raw || "{}");
  const user = {
    id: identity,
    is_anonymous: false,
    identities: [{ provider }],
    app_metadata: { provider },
    user_metadata: {},
  };
  if (url.pathname === "/auth/v1/token") {
    if (
      url.searchParams.get("grant_type") !== "pkce" ||
      auth.get(body.auth_code) !== createHash("sha256").update(body.code_verifier).digest("base64url")
    )
      return send(null, 400);
    auth.delete(body.auth_code);
    exchanges++;
    return send({
      user,
      access_token: jwt,
      refresh_token: "test-refresh",
      expires_in: 3600,
      token_type: "bearer",
    });
  }
  if (req.headers.authorization !== "Bearer " + jwt) return send(null, 401);
  if (url.pathname === "/auth/v1/user") return send(user);
  if (url.pathname === "/auth/v1/logout") return send({});
  if (url.pathname === "/rest/v1/rpc/issue_village_ticket") return send(await ticket(body.document_id));
  return send(null, 404);
});
await new Promise((ok, fail) => server.on("error", fail).listen(56321, "127.0.0.1", ok));
const browser = await (process.env.WEBKIT ? webkit : chromium).launch();
try {
  const app = await browser.newContext();
  const doc = randomUUID();
  const headers = { origin: site, "Content-Type": "application/json" };
  const exchange = await app.request.post(api + "/session", {
    headers,
    data: { viewId: doc, code: await ticket(doc) },
  });
  assert.equal(exchange.status(), 200);
  const { csrf } = await exchange.json();
  const act = async (action, data = {}) => {
    const result = await app.request.post(api + "/posts", {
      headers: { ...headers, "x-village-view": doc, "x-village-csrf": csrf },
      data: { action, data: { key: randomUUID().replaceAll("-", ""), ...data } },
    });
    assert.equal(result.status(), 200);
    return result.json();
  };
  const label = "QA" + identity.slice(0, 6);
  await act("publish", {
    entry,
    nickname: label,
    reason: label + " original",
    consent: true,
    consentVersion: 1,
    locale: "ko",
  });
  const page = await browser.newPage({
    locale: "ko-KR",
    viewport: { width: process.env.WEBKIT ? 390 : 1440, height: 900 },
  });
  page.setDefaultTimeout(14000);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const cafe = pageURL + "?room=cafe";
  await page.route("**/api/pokitstory-books?*", (r) => r.fulfill({ json: { items: [entry.book] } }));
  await page.goto(pageURL);
  await button("로그인").waitFor();
  const capture = async (name) => {
    if (!process.env.SCREENSHOTS) return;
    await page.waitForTimeout(650);
    await page.screenshot({ path: process.env.SCREENSHOTS + "-" + name + ".png", animations: "disabled" });
  };
  await capture("square");
  // Start with the café as the initial document, including a deep link to one edition.
  for (const [url, label] of [
    [cafe, "마을"],
    [cafe + "&store=kr&book=" + entry.book.itemId + "&page=2#room-reviews", "마을"],
    [cafe, "Village"],
  ]) {
    await page.goto(url);
    await button("로그인 후 리뷰 쓰기").waitFor();
    await page.getByRole("link", { name: label, exact: true }).click();
    await page.locator('main[data-room="square"] .guest-entry').waitFor();
    assert.equal(page.url(), pageURL);
    await page.reload();
    await page.locator('main[data-room="square"] .guest-entry').waitFor();
  }
  await page.goto(cafe);
  await button("로그인 후 리뷰 쓰기").waitFor();
  await capture("guest");

  await page.getByText(label + " original", { exact: true }).waitFor();
  assert.equal(await button("내 추천").count(), 0);
  for (const action of [
    "list",
    "lookup",
    "publish",
    "edit",
    "heart",
    "bookmark",
    "remove",
    "rename",
    "hide",
    "unhide",
    "report",
    "block",
    "blocks",
    "unblock",
    "activity",
    "status",
  ]) {
    const result = await page.request.post(api + "/posts", { headers, data: { action, data: {} } });
    assert.equal(result.status(), 401, action);
  }
  assert.equal(
    (
      await page.request.post(api + "/auth", {
        headers: { ...headers, origin: "https://untrusted.invalid" },
        data: { action: "login", provider: "google" },
      })
    ).status(),
    403,
  );
  await button("로그인 후 리뷰 쓰기").click();
  await page.getByText(/로그인하지 못했어요/).waitFor();
  assert.equal(await page.locator("[data-provider]").count(), 0);
  await button("로그인 후 리뷰 쓰기").click();
  // Browsers offer both web participation and an optional app download.
  const download = page.locator("main footer");
  assert.match(await download.innerText(), /Daylight 앱에서도/);
  const store = await download.getByRole("link", { name: "App Store에서 Daylight 받기" }).getAttribute("href");
  assert.match(store, /^https:\/\/apps\.apple\.com\/kr\/.+\/id6762331629$/);
  const qr = download.getByRole("link", { name: /QR/ });
  assert.equal(await qr.getAttribute("href"), store);
  await qr.locator("svg").waitFor();
  assert.doesNotMatch(await page.locator("main").innerText(), /Daylight 앱에 로그인/);
  const unsupported = await page.request.post(api + "/auth", {
    headers,
    data: { action: "login", provider: "unsupported" },
  });
  assert.equal(unsupported.status(), 400);
  for (const id of ["google", "apple"]) {
    external = { [id]: true, unsupported: true };
    if (id === "apple") {
      await page.goto(cafe + "&store=kr&book=" + entry.book.itemId + "&page=2");
    }
    const before = page.url();
    await button("로그인 후 리뷰 쓰기").click();
    await page.locator('[data-provider="' + id + '"]').waitFor();
    assert.equal(await page.locator("[data-provider]").count(), 1);
    assert.doesNotMatch(await page.locator("main").innerText(), /기존 앱|웹에서 쓰던 계정|계정 연결/);
    await capture("providers-" + id);
    await page.locator('[data-provider="' + id + '"]').click();
    await button("내 추천").waitFor();
    assert.equal(provider, id);
    assert.equal(page.url(), before);
    await page.reload();
    await button("내 추천").waitFor();
    await capture("member-" + id);
    await qr.locator("svg").waitFor();
    assert.equal(
      await page.evaluate(() => /village-access=|village-refresh=|village-pkce=/.test(document.cookie)),
      false,
    );
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await button("내 추천").click();
    if (id === "google") {
      const row = page.locator("article").filter({ hasText: label + " original" });
      await row.getByRole("button", { name: "더보기", exact: true }).click();
      await row.getByRole("button", { name: "수정", exact: true }).click();
      await page.locator("textarea").fill(label + " edited");
      await button("저장").click();
      await page.getByText(label + " edited", { exact: true }).waitFor();
      assert.equal((await act("list", { scope: "mine" })).posts[0].reason, label + " edited");
      await button("리뷰 쓰기").click();
      await page.getByRole("searchbox").fill("설국");
      await button("검색").click();
      await page
        .getByRole("region", { name: "책 제목이나 저자 검색" })
        .getByRole("button", { name: /설국/ })
        .click();
      assert.equal(await page.locator("textarea").inputValue(), label + " edited");
      await page.locator(".village-editor-bar button").last().click();
    } else await page.getByText(label + " edited", { exact: true }).waitFor();
    await button("로그아웃").click();
    await button("로그인 후 리뷰 쓰기").waitFor();
    assert.equal(await button("내 추천").count(), 0);
  }
  // A different web reader can participate without any native bridge.
  identity = randomUUID();
  jwt = authToken();
  external = { google: true, apple: true };
  await page.goto(cafe);
  await button("로그인 후 리뷰 쓰기").click();
  await page.locator('[data-provider="google"]').waitFor();
  assert.equal(await page.locator("[data-provider]").count(), 2);
  await capture("providers");
  await page.locator('[data-provider="google"]').click();
  const form = page.locator(".village-naming");
  await form.locator("input:not([type=checkbox])").fill("QA" + identity.slice(0, 6));
  await form.getByRole("checkbox").check();
  await form.locator("button[type=submit]").click();
  const post = page.locator("article").filter({ hasText: label + " edited" });
  await post.locator("button.village-like-count").click();
  await post.locator("button.village-like-count[aria-pressed=true][aria-busy=false]").waitFor();
  await post.locator("button.village-bookmark").click();
  await post.locator("button.village-bookmark[aria-pressed=true][aria-busy=false]").waitFor();
  await page.reload();
  await post.locator("button.village-like-count[aria-pressed=true]").waitFor();
  await post.locator("button.village-bookmark[aria-pressed=true]").waitFor();
  await button("리뷰 쓰기").click();
  await page.getByRole("searchbox").fill("설국");
  await button("검색").click();
  await page.locator(".village-pick-book").first().waitFor();
  await capture("picker");
  await page.locator(".village-pick-book").first().click();
  await page.locator("textarea").fill(label + " browser review");
  await button("게시하기").click();
  await page
    .locator("article .village-reason")
    .filter({ hasText: label + " browser review" })
    .waitFor();
  assert.equal(
    (await act("list")).posts.some((note) => note.reason === label + " browser review"),
    true,
  );
  assert.equal(exchanges, 3);
  console.log(
    "PASS guest, CSRF, Google/Apple PKCE, app → web edit → app, search, logout, profile, like, bookmark, web publish",
  );
} finally {
  await browser.close();
  server.close();
}
