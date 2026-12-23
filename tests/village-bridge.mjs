import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
const cases = JSON.parse(
  readFileSync(new URL("./village.contract.json", import.meta.url)),
);
const origin = "http://localhost:3107",
  pageURL = origin + "/app/village",
  api = origin + "/api/library-notes/v1";
const postgres = process.env.VILLAGE_LOCAL_AUTH === "supabase";
import { reader } from "./village-reader.mjs";
let ticket = reader();
const identity = randomUUID();
const browser = await chromium.launch();
const native = await browser.newContext({
  viewport: { width: 402, height: 740 },
});
const page = await native.newPage();
page.setDefaultTimeout(9000);
const books = [
  cases.save.payload,
  {
    source: "apple-books",
    book: {
      itemId: 731597025,
      title: "Bad Feminist",
      author: "Roxane Gay",
      link: "https://books.apple.com/us/book/bad-feminist/id731597025",
    },
  },
];
const marker = "QA" + identity.slice(0, 7);
const apiHeaders = { origin, "Content-Type": "application/json" };
const seed = await browser.newContext();
const doc = randomUUID();
const created = [];
let csrf;
async function act(action, data) {
  const r = await seed.request.post(api + "/posts", {
    headers: { ...apiHeaders, "x-village-view": doc, "x-village-csrf": csrf },
    data: { action, data: { key: randomUUID().replaceAll("-", ""), ...data } },
  });
  assert.equal(
    r.status(),
    200,
    action + " " + r.status() + " " + (await r.text()).slice(0, 80),
  );
  return (await r.json()).posts;
}
try {
  const code = await ticket(doc);
  const exchange = (data) =>
    seed.request.post(api + "/session", { headers: apiHeaders, data });
  assert.equal((await exchange({ code, viewId: randomUUID() })).status(), 403);
  const session = await exchange({ code, viewId: doc });
  assert.equal(session.status(), 200);
  csrf = (await session.json()).csrf;
  assert.equal((await exchange({ code, viewId: doc })).status(), 403);
  assert.equal(
    (
      await seed.request.post(api + "/posts", {
        headers: apiHeaders,
        data: { action: "list" },
      })
    ).status(),
    401,
  );
  for (const entry of books) {
    const list = await act("publish", {
      entry,
      nickname: marker,
      reason: marker + " " + entry.source,
      consent: true,
      consentVersion: 1,
      locale: "ko",
    });
    created.push(
      list.find((n) => n.nickname === marker && n.entry.source === entry.source)
        .id,
    );
  }
  ticket = reader();
  await page.goto(pageURL);
  await page.getByText(marker + " yes24", { exact: true }).waitFor();
  const articles = await page.locator("article").count();
  assert.equal(await page.locator('article button[aria-haspopup="dialog"]').count(), articles);
  assert.equal(await page.locator('main button:not([aria-haspopup="dialog"])').count(), 0);
  assert.equal(await page.locator("article a").count(), 0);
  const invitation = page.locator("main footer");
  const store = await invitation.locator(":scope > a").getAttribute("href");
  assert.match(store, /id6762331629$/);
  const qr = invitation.getByRole("link", { name: /QR/ });
  assert.equal(await qr.getAttribute("href"), store);
  await qr.locator("svg").waitFor();
  const rows = page.locator("article").filter({ hasText: marker });
  const publicNotes = await rows.locator("p").allTextContents();
  assert.equal(publicNotes.length, 2);
  await page.exposeFunction("testTicket", ticket);
  await page.addInitScript(() => {
    window.calls = [];
    window.visit = crypto.randomUUID();
    window.ReactNativeWebView = {
      async postMessage(raw) {
        const msg = JSON.parse(raw);
        window.calls.push(msg);
        if (
          msg.type === "daylight.notes.ready.v1" &&
          window.calls.length === 1
        ) {
          const code = await window.testTicket(window.visit);
          window.dispatchEvent(
            new MessageEvent("message", {
              data: JSON.stringify({
                type: "daylight.notes.init.v1",
                viewId: window.visit,
                requestId: msg.requestId,
                payload: { locale: localStorage.testLanguage || "ko", code },
              }),
            }),
          );
        }
      },
    };
  });
  // Localhost has no storefront header. Simulate the US listing for the save round-trip.
  await page.route("**/api/library-books?operation=app-availability&*", route =>
    route.fulfill({ json: { items: [{ itemId: books[1].book.itemId, country: "us" }] } }));
  await page.reload();
  const last = () => page.evaluate(() => window.calls.at(-1));
  const send = async (action, payload, requestId) =>
    page.evaluate(
      ({ action, payload, requestId }) =>
        window.dispatchEvent(
          new MessageEvent("message", {
            data: JSON.stringify({
              viewId: window.visit,
              type: "daylight.notes." + action + ".v1",
              requestId: requestId || window.calls.at(-1).requestId,
              payload,
            }),
          }),
        ),
      { action, payload, requestId },
    );
  const choose = page.locator("header button");
  await choose.waitFor();
  assert.deepEqual(
    { ...(await page.evaluate(() => window.calls[0])), requestId: "start" },
    cases.ready,
  );
  await choose.click();
  assert.deepEqual(
    { ...(await last()), viewId: "visit", requestId: "choose" },
    cases.pick,
  );
  await send("picked", { result: "cancelled" });
  await choose.click();
  await send("picked", { result: "selected", selection: books[0] });
  await page.locator("textarea").waitFor();
  assert.equal(await page.locator("textarea").inputValue(), "");
  await send("back", {}, "back1");
  assert.equal((await last()).payload.result, "handled");
  if (process.env.NEXT_PUBLIC_VILLAGE_LIBRARY_SAVE !== "0") {
    for (const [i, entry] of books.entries()) {
      const row = rows.filter({ hasText: marker + " " + entry.source });
      await row.getByRole("button", { name: /서재에 담기/ }).click();
      const msg = await last();
      assert.equal(msg.type, "daylight.notes.save.v1");
      assert.equal(msg.payload.source, entry.source);
      assert.equal(msg.payload.book.itemId, entry.book.itemId);
      assert.equal(msg.payload.book.title, entry.book.title);
      assert.ok(msg.payload.book.author.includes(entry.book.author));
      assert.ok(msg.payload.book.link.endsWith(String(entry.book.itemId)));
      await send("saved", { result: i ? "exists" : "added" });
      await row.getByText(i ? /이미 서재/ : /담았어요/).waitFor();
    }
  } else {
    assert.equal(await rows.getByRole("button", { name: /서재에 담기/ }).count(), 0);
  }
  await send("back", {}, "back2");
  assert.equal((await last()).payload.result, "close");
  for (const [lang, heading] of [
    ["en", "Share books you love with neighbors"],
    ["ja", "好きな本を村のみんなに紹介しよう"],
    ["zh-TW", "和村裡的鄰居分享你喜歡的書"],
  ]) {
    await page.evaluate((l) => (localStorage.testLanguage = l), lang);
    await page.reload();
    await page.locator("h1").getByText(heading).waitFor();
    assert.equal(page.url(), pageURL);
    assert.deepEqual(await rows.locator("p").allTextContents(), publicNotes);
  }
  console.log(
    "Passed: ticket, replay, consent boundary, cancel, pick, back, two editions, four locales",
    postgres ? "Supabase" : "PGlite",
  );
} finally {
  try {
    for (const id of created) await act("remove", { id, version: 1 });
  } finally {
    await browser.close();
  }
}
