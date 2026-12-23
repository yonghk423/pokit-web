import { chromium } from "playwright";
import assert from "node:assert/strict";
import {
  page,
  act,
  click,
  row,
  yes,
  apple,
  key,
  marker,
  api,
  origin,
  start,
} from "./village-harness.mjs";
const browser = await chromium.launch();
const text = "눈길을 따라 👨‍👩‍👧‍👦";
let a, b;
try {
  a = await page(browser, 320);
  await a.locator("#village-name").fill(marker);
  const agree = a.getByRole("checkbox");
  const enter = a.getByRole("button", { name: "확인", exact: true });
  assert(await enter.isDisabled());
  await agree.check();
  await enter.click();
  await start(a);
  await a.locator("textarea").fill("👨‍👩‍👧‍👦".repeat(40));
  await a.getByText(/40 \/ 120/).waitFor();
  assert(await a.evaluate(() => document.documentElement.scrollWidth <= 320));
  await click(a, "취소");
  await start(a);
  assert.equal(await a.locator("textarea").inputValue(), "");
  await a.locator("textarea").fill(text);
  await a.route(
    api,
    async (route) => {
      const req = route.request().postDataJSON();
      if (req.action !== "publish") return route.continue();
      const response = await route.fetch();
      assert.equal(response.status(), 200);
      await route.abort();
    },
    { times: 1 },
  );
  await click(a, "게시하기");
  await click(a, "등록 확인");
  await click(row(a, text), "더보기");
  await row(a, text).getByText("수정").waitFor();
  await click(row(a, text), "취소");
  assert.equal(
    await a.evaluate(() => localStorage.getItem("test-draft-yes24:252513")),
    null,
  );
  const me = (await act(a, "list", { scope: "mine" })).posts;
  assert.equal(me.length, 1);
  const post = me[0];
  assert.equal(post.entry.book.totalPages, 163);
  const { id, version } = post;
  await act(a, "heart", { id, liked: true }, 403);
  await act(
    a,
    "publish",
    { entry: yes, reason: "duplicate", locale: "ko" },
    409,
  );
  await act(
    a,
    "publish",
    {
      entry: { ...apple, book: { ...apple.book, itemId: 15 } },
      reason: text,
      locale: "en",
    },
    422,
  );
  await act(
    a,
    "publish",
    { entry: apple, reason: "https://test.example/", locale: "ko" },
    422,
  );
  await start(a);
  assert.equal(await a.locator("textarea").inputValue(), text);
  await a.locator("textarea").fill("수정한 추천");
  await click(a, "저장");
  await row(a, "수정한 추천").waitFor();
  await act(a, "edit", { id, version, reason: "stale" }, 409);
  await a.evaluate(() => (window.pick = window.other));
  await start(a);
  await a.locator("textarea").fill("Another edition");
  await click(a, "게시하기");
  await row(a, "Another edition").waitFor();
  await click(a, "내 추천");
  await click(a, /닉네임 변경/);
  const newName = "꽃" + marker;
  await a.locator("form input").fill(newName);
  await click(a, "저장");
  await a.locator("form input").waitFor({ state: "detached" });
  assert.equal(await row(a, newName).count(), 2);
  b = await page(browser, 402);
  const card = row(b, "수정한 추천");
  await act(b, "edit", { id, version: 2, reason: "not mine" }, 403);
  await act(b, "remove", { id, version: 2 }, 403);
  await act(
    b,
    "publish",
    { entry: yes, reason: text, nickname: "NoConsent", locale: "en" },
    422,
  );
  await act(a, "bookmark", { id, bookmarked: true }, 403);
  await click(card, "북마크 추가");
  await card.getByRole("button", { name: "북마크 해제" }).waitFor();
  assert.equal(await b.evaluate(() => window.log.some((m) => m.action === "save")), false);
  await b.reload();
  await click(b, "북마크");
  await b.locator('nav [aria-current="page"]').filter({ hasText: "북마크" }).waitFor();
  assert.equal(await b.locator("article").count(), 1);
  assert.equal((await act(a, "list", { scope: "bookmarks" })).posts.length, 0);
  await click(card, "북마크 해제");
  await card.waitFor({ state: "detached" });
  await b.getByText(/추천 글의 북마크 아이콘/).waitFor();
  await click(b, "전체");
  await card.getByRole("button", { name: "북마크 추가" }).waitFor();
  await b.route(api, (route) => route.abort(), { times: 1 });
  await click(card, /공감/);
  await b.locator("main [role=alert]").waitFor();
  await card.locator('button[aria-label^="공감"]:enabled').waitFor();
  assert.equal(
    await card.getByRole("button", { name: /공감/ }).getAttribute("aria-pressed"),
    "false",
  );
  await b.context().clearCookies();
  await click(card, /공감/);
  await card.locator('button[aria-label^="공감"][aria-pressed=true]:enabled').waitFor();
  assert.equal(
    await b.evaluate(
      () => window.log.filter((m) => m.action === "renew").length,
    ),
    1,
  );
  const retryKey = key();
  const result = await Promise.all(
    [1, 2, 3].map(() => act(b, "heart", { id, liked: true, key: retryKey })),
  );
  for (const r of result) assert.equal(r.posts[0].likes, 1);
  await click(card, /공감/);
  await card.locator('button[aria-label^="공감"][aria-pressed=false]:enabled').waitFor();
  assert.equal(
    (await act(a, "lookup", { source: "yes24", itemId: 252513 })).posts[0]
      .likes,
    0,
  );
  if (process.env.NEXT_PUBLIC_VILLAGE_LIBRARY_SAVE !== "0") {
    await b.evaluate(() => (window.full = true));
    await click(card, /서재에 담기/);
    await b.evaluate(() => (window.full = false));
    await click(card, "다시 시도");
    await click(card, "책 보기");
    assert.equal(
      await b.evaluate(
        () =>
          window.log.at(-1).payload.requestId ===
          window.log.filter((m) => m.action === "save").at(-1).requestId,
      ),
      true,
    );
  } else {
    assert.equal(await card.getByRole("button", { name: /서재에 담기/ }).count(), 0);
  }
  const pub = await b.request.get(api);
  const notes = (await pub.json()).posts.filter((n) => n.nickname === newName);
  assert.equal(notes.length, 2);
  for (const n of notes)
    for (const k of ["mine", "liked", "bookmarked", "version", "owner_id", "userId"])
      assert.ok(!(k in n));
  assert.deepEqual(
    notes.map((n) => n.entry.source),
    ["apple-books", "yes24"],
  );
  assert.equal(
    (
      await b.request.post(api, {
        headers: { origin },
        data: { action: "list" },
      })
    ).status(),
    401,
  );
  const cursor = notes[0];
  const next = await act(b, "list", {
    before: { time: cursor.createdAt, id: cursor.id },
  });
  assert.equal(next.posts[0].id, id);
  await click(row(a, "수정한 추천"), "더보기");
  await click(row(a, "수정한 추천"), "삭제");
  await row(a, "수정한 추천").getByText(/서재의 책은 남아요/).waitFor();
  await click(row(a, "수정한 추천"), "삭제");
  await row(a, "수정한 추천").waitFor({ state: "detached" });
  await act(b, "heart", { id, liked: true }, 404);
  console.log(
    "PASS: two anonymous readers, direct publish, emoji, consent, dropped publish response, edition validation, version conflict, own list, profile, authorization, like rollback/renewal/replay/undo, library action settings, public privacy, cursor, delete",
  );
} finally {
  if (a)
    try {
      const { posts } = await act(a, "list", { scope: "mine" });
      for (const { id, version } of posts)
        await act(a, "remove", { id, version });
    } catch (e) {
      console.error(e.message);
    }
  await browser.close();
}
