// Run against a local dev server. No reader accounts, writes or third-party images.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { chromium } from "playwright";

const base = new URL(process.argv[2] || "http://127.0.0.1:3198").origin;
assert(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    locale: "ko-KR",
    hasTouch: true,
    isMobile: true,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(12000);
  const posts = [
    {
      nickname: "한서윤",
      reason:
        "첫 문장을 읽고 나니 눈 내리는 날 기차를 타고 싶어졌어요. 겨울에 다시 꺼내 읽고 싶은 책이에요.",
      entry: {
        source: "yes24",
        book: {
          itemId: 252513,
          title: "설국",
          author: "가와바타 야스나리",
          totalPages: 163,
          coverUrl: "https://image.yes24.com/goods/252513/L",
          link: "https://www.yes24.com/product/goods/252513",
        },
      },
    },
    {
      nickname: "🧑‍🎨오후의책갈피와고양이",
      reason: "A book I picked up again after a long time.",
      entry: {
        source: "apple-books",
        book: {
          title: "Bad Feminist",
          author: "Roxane Gay",
          itemId: 731597025,
          link: "https://books.apple.com/us/book/id731597025",
          coverUrl:
            "https://is1-ssl.mzstatic.com/image/thumb/test/600x600bb.jpg",
        },
      },
    },
    {
      nickname: null,
      reason: "가".repeat(120),
      entry: {
        source: "yes24",
        book: {
          title: "T".repeat(120),
          author: "A".repeat(100),
          itemId: 3,
          coverUrl: "https://invalid.example/3",
        },
      },
    },
  ].map((n, i) => ({
    ...n,
    id: String(i + 1),
    mine: i === 2,
    likes: i === 2 ? 0 : 12,
    liked: i === 1,
    version: 1,
    createdAt: new Date(Date.now() - 120000).toISOString(),
  }));
  await page.addInitScript(() => {
    window.out = [];
    window.ReactNativeWebView = {
      postMessage(raw) {
        const m = JSON.parse(raw);
        window.out.push(m);
        const emit = (action, payload) =>
          window.dispatchEvent(
            new MessageEvent("message", {
              data: JSON.stringify({
                requestId: m.requestId,
                type: "daylight.notes." + action + ".v1",
                viewId: "view",
                payload,
              }),
            }),
          );
        if (m.type === "daylight.notes.ready.v1")
          emit("init", {
            locale: "ko",
            code: "test",
            features: ["reveal", "draft", "editing"],
            month: "2026-12",
          });
        if (m.type === "daylight.notes.save.v1")
          emit("saved", { result: "added" });
        if (m.type === "daylight.notes.pick.v1")
          emit("picked", { result: "selected", selection: window.selectedBook });
      },
    };
  });
  const translations = [];
  const calls = [];
  const hold = {};
  let hidden = false;
  let published, publishKey;
  await page.route("**/*", async (route) => {
    const request = route.request(),
      url = new URL(request.url());
    if (url.origin !== base) {
      if (url.hostname === "invalid.example") errors.push("untrusted cover");
      if (["image.yes24.com", "is1-ssl.mzstatic.com"].includes(url.hostname))
        return route.fulfill({
          contentType: "image/svg+xml",
          body: '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="120"><rect width="80" height="120" fill="teal"/></svg>',
        });
      return route.abort();
    }
    if (!url.pathname.startsWith("/api/")) return route.continue();
    if (!url.pathname.startsWith("/api/library-notes/v1/"))
      return route.abort();
    if (url.pathname === "/api/library-notes/v1/translate") {
      const body = request.postDataJSON();
      translations.push(body);
      if (body.target === "ja") return route.fulfill({ status: 429, json: {} });
      const text = { ko: "오랜만에 다시 펼친 책이에요.", en: "Translated en", "zh-TW": "翻譯的書評" };
      return route.fulfill({ json: { text: text[body.target] } });
    }
    const { action, data } = request.postDataJSON();
    calls.push(action || "session");
    if (action === "publish") {
      if (data.entry.source === "apple-books") {
        assert.equal(data.entry.book.itemId, posts[1].entry.book.itemId);
        const note = { ...posts[1], id: "5", mine: true, nickname: "나무", reason: data.reason };
        return route.fulfill({ json: { posts: [note] } });
      }
      assert.equal(data.entry.book.itemId, posts[0].entry.book.itemId);
      assert.equal(data.reason, "겨울에 읽기 좋아요.");
      publishKey = data.key;
      published = { ...posts[0], id: "4", mine: true, nickname: "나무", reason: data.reason };
      // The server accepted the recommendation but its response was lost.
      return route.abort();
    }
    if (action === "status") {
      assert.equal(data.key, publishKey);
      assert.equal(data.operation, "publish");
      return route.fulfill({ json: { posts: [published] } });
    }
    if (action === "edit") {
      assert.equal(data.id, published.id);
      assert.equal(data.version, published.version);
      published = { ...published, reason: data.reason, version: 2 };
      return route.fulfill({ json: { posts: [published] } });
    }
    if (action === "hide" || action === "unhide") {
      assert.equal(data.id, posts[0].id);
      hidden = action === "hide";
      return route.fulfill({ json: { [hidden ? "hidden" : "unhidden"]: data.id } });
    }
    if (action === "list" && ["hidden", "feed"].includes(data.scope)) {
      const visible = data.scope === "hidden" ? (hidden ? [posts[0]] : []) : posts.slice(Number(hidden));
      return route.fulfill({json:{nickname:"나무",mode:"on",posts:visible,hasMore:false}});
    }
    if (action === "list") {
      assert.equal(data.scope, "mine");
      return route.fulfill({ json: { nickname: "나무", mode: "on", posts: [published], hasMore: false } });
    }
    if (action === "remove") {
      assert.equal(data.id, published.id);
      assert.equal(data.version, 2);
      assert.ok(data.key);
      return route.fulfill({ json: { posts: [] } });
    }
    if (action === "bookmark" || action === "heart") {
      if (await hold[action]?.promise === "fail") return route.abort();
      if (action === "bookmark") return route.fulfill({ json: { bookmarked: data.bookmarked } });
      const item = posts.find((p) => p.id === data.id);
      return route.fulfill({
        json: {
          posts: [
            {
              ...item,
              liked: data.liked,
              likes: item.likes + Number(data.liked),
            },
          ],
        },
      });
    }
    return route.fulfill({
      json: {
        mode: "on",
        csrf: "test",
        nickname: "나무",
        posts: action === "lookup" ? [] : posts,
        hasMore: false,
      },
    });
  });
  await page.goto(base + "/app/village", { waitUntil: "domcontentloaded" });
  const items = page.locator("article"),
    first = items.nth(0),
    second = items.nth(1),
    own = items.nth(2);
  await first.waitFor();
  assert.equal(await items.count(), 3);
  assert.equal(await page.locator(".cafe-audio").count(), 0);
  const target = first.getByRole("combobox", { name: "번역할 언어" });
  assert.equal(await target.inputValue(), "ko");
  assert.deepEqual(await target.locator("option").evaluateAll(opts => opts.map(o => o.value)), ["ko", "en", "ja", "zh-TW"]);
  assert.deepEqual(translations, []);
  const original = first.getByRole("button", { name: "원문 보기" });
  await first.getByRole("button", { name: "번역하기" }).tap();
  await first.getByText("원문과 같아요").waitFor();
  assert.equal(await first.locator(".village-reason").innerText(), posts[0].reason);
  assert.deepEqual(translations, []);
  await second.getByRole("button", { name: "번역하기" }).tap();
  await second.getByText("오랜만에 다시 펼친 책이에요.").waitFor();
  assert.deepEqual(translations, [{
    id: posts[1].id, target: "ko", hash: createHash("sha256").update(posts[1].reason).digest("hex"),
  }]);
  await second.getByRole("button", { name: "원문 보기" }).tap();
  await target.selectOption("en");
  await first.locator('p[lang="en"]').waitFor();
  assert.equal(await first.locator(".village-reason").innerText(), "Translated en");
  await original.tap();
  assert.equal(await first.locator(".village-reason").innerText(), posts[0].reason);
  await target.selectOption("ja");
  await first.getByText(/지금은 번역 요청이 많아요/).waitFor();
  assert.equal(await first.locator(".village-reason").innerText(), posts[0].reason);
  await target.selectOption("zh-TW");
  await first.getByText("翻譯的書評").waitFor();
  await target.selectOption("ko");
  await first.getByText("원문과 같아요").waitFor();
  await target.selectOption("en");
  await first.getByText("Translated en").waitFor();
  await original.tap();
  assert.equal(translations.length, 4);
  assert.equal(await first.locator("bdi").textContent(), "한서윤");
  assert.equal(await items.locator('button[aria-haspopup="dialog"]').count(), 3);
  assert.equal(await items.getByRole("link").count(), 0);
  assert.doesNotMatch(await first.innerText(), /163쪽/);
  assert.equal(await second.locator("bdi").textContent(), posts[1].nickname);
  for (const item of [first, second, own]) {
    const name = item.locator("bdi");
    const reason = item.locator(":scope > p");
    assert.equal(await name.evaluate((el) => el.previousElementSibling === null), true);
    assert.equal((await name.boundingBox()).x, (await reason.boundingBox()).x);
    const time = await item.locator("time").boundingBox();
    const byline = await name.boundingBox();
    assert(time.x >= byline.x + byline.width || time.y >= byline.y + byline.height);
  }
  assert.equal(await own.locator("bdi").textContent(), "익명 독자");
  assert.equal(
    await own.getByRole("button", { name: /공감|서재에 담기/ }).count(),
    0,
  );
  const more = (card) => card.getByRole("button", { name: "더보기" });
  assert.equal(await own.getByRole("button", { name: /수정|삭제/ }).count(), 0);
  await own.locator('button[aria-haspopup="dialog"]').tap();
  const ownPreview = page.getByRole("dialog");
  await ownPreview.waitFor();
  assert.equal(await ownPreview.getByRole("button", { name: /서재에 담기|책 보기/ }).count(), 0);
  await ownPreview.getByRole("button", { name: "닫기" }).tap();
  const panel = own.locator(".village-menu-panel");
  const settle = (card) => card.locator(".village-menu-panel").evaluate(async el => {
    await Promise.all(el.getAnimations().map(animation => animation.finished));
    return el.getBoundingClientRect().height;
  });
  assert.equal(await settle(own), 0);
  await more(own).tap();
  await own.getByRole("button", { name: "삭제" }).waitFor();
  assert(await settle(own) >= 44);
  assert.deepEqual(await own.locator(".village-menu button").allTextContents(), ["•••", "수정", "삭제", "취소"]);
  assert.equal(await first.locator("time").innerText(), "2분 전");
  assert.deepEqual(calls, ["session"]);
  if (process.env.VILLAGE_SHOTS) {
    await page.screenshot({
      path: process.env.VILLAGE_SHOTS + "/village-feed.png",
    });
    await own.getByRole("button", { name: "수정" }).locator("..").screenshot({
      path: process.env.VILLAGE_SHOTS + "/owner-actions.png",
    });
  }
  const checkMenu = async (card) => {
    const colors = await card.locator(".village-options button").evaluateAll(buttons => {
      // Resolve color-mix and RGB to the same sRGB coordinates in both engines.
      const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
      const luminance = color => {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b] = Array.from(ctx.getImageData(0, 0, 1, 1).data, n => {
          const v = n / 255;
          return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      return buttons.map(button => {
        const style = getComputedStyle(button);
        const fg = luminance(style.color);
        const bg = luminance(style.backgroundColor);
        return {
          color: style.color, label: button.innerText,
          frame: button.querySelector("svg").getBoundingClientRect().height,
          radius: style.borderRadius,
          overlay: getComputedStyle(button, "::before").content,
          ratio: (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05),
        };
      });
    });
    assert(colors.length >= 2);
    assert.equal(new Set(colors.map(item => item.color)).size, colors.length);
    for (const { label, overlay, ratio, radius, frame } of colors) {
      assert.equal(radius, "0px");
      assert.equal(frame, 32);
      assert.equal(overlay, "none", label + " must not be covered by a frame");
      assert(ratio >= 4.5, label + " contrast " + ratio.toFixed(2));
    }
  };
  const heartColor = (card, property) => card.locator(".village-like-count svg")
    .evaluate((icon, name) => getComputedStyle(icon)[name], property);
  await checkMenu(own);
  assert.equal(await heartColor(own, "fill"), "rgb(201, 43, 57)");
  assert.equal(await heartColor(first, "stroke"), "rgb(201, 43, 57)");
  await page.getByRole("button", { name: "밤으로 전환" }).click();
  await page.locator('.village-sky[data-night="true"]').waitFor();
  await checkMenu(own);
  assert.equal(await heartColor(own, "fill"), "rgb(255, 133, 139)");
  assert.equal(await heartColor(first, "stroke"), "rgb(255, 133, 139)");
  await page.getByRole("button", { name: "낮으로 전환" }).click();
  await page.locator('.village-sky[data-night="false"]').waitFor();
  const checkActionRow = async (card, labels) => {
    await settle(card);
    const boxes = await Promise.all(labels.map((name) =>
      card.getByRole("button", { name, exact: true }).boundingBox(),
    ));
    for (const [i, box] of boxes.entries()) {
      assert.equal(box.y, boxes[0].y);
      assert(box.width >= 44 && box.height >= 44);
      if (i) assert(boxes[i - 1].x + boxes[i - 1].width < box.x);
    }
  };
  for (const width of [320, 375, 390, 430, 744]) {
    await page.setViewportSize({ width, height: 844 });
    await checkActionRow(own, ["수정", "삭제", "취소"]);
    const details = first.locator(".village-details");
    const author = await details.locator("span[dir]").boundingBox();
    const hint = await details.locator(".village-detail-hint").boundingBox();
    assert.equal(author.height, hint.height);
    // At 320px the whole link can wrap to the next line, never half a line.
    const offset = hint.y - author.y;
    assert(Math.abs(offset) <= 1 || (width === 320 && Math.abs(offset - author.height) <= 1));
    assert.equal(await details.locator(".village-detail-hint").evaluate(el => getComputedStyle(el).paddingTop), "0px");
    assert((await own.locator(".village-details").boundingBox()).height <= 100);
    const bookmark = await first.getByRole("button", { name: "북마크 추가" }).boundingBox();
    const heart = await first.getByRole("button", { name: "공감 12" }).boundingBox();
    assert.equal(bookmark.y, heart.y);
    if (process.env.NEXT_PUBLIC_VILLAGE_LIBRARY_SAVE !== "0") {
      const shelf = await first.getByRole("button", { name: /서재에 담기/ }).boundingBox();
      assert.equal(bookmark.y, shelf.y);
      assert.equal(shelf.x + shelf.width, bookmark.x);
      assert(heart.x + heart.width < shelf.x);
    } else {
      assert(heart.x + heart.width < bookmark.x);
    }
    assert(heart.width >= 44);
    for (const item of [first, second, own]) {
      const valid = await item.evaluate((el) => {
        const rects = Array.from(el.querySelectorAll("button,a")).map((b) =>
          b.getBoundingClientRect(),
        );
        return (
          el.scrollWidth <= el.clientWidth + 1 &&
          rects.every(
            (a, i) =>
              a.height >= 44 &&
              rects
                .slice(i + 1)
                .every(
                  (b) =>
                    a.left >= b.right ||
                    b.left >= a.right ||
                    a.top >= b.bottom ||
                    b.top >= a.bottom,
                ),
          )
        );
      });
      assert(valid, "card overflow or overlapping targets at " + width);
    }
  }
  await own.getByRole("button", { name: "취소" }).tap();
  assert.equal(await own.getByRole("button", { name: "수정" }).count(), 0);
  assert.equal(await settle(own), 0);
  assert(await more(own).evaluate(button => button === document.activeElement));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await more(own).tap();
  assert.equal(await panel.evaluate(el => el.getAnimations().length), 0);
  await more(own).tap();
  assert.equal(await settle(own), 0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const btn = (name) => first.getByRole("button", { name });
  const textColor = (button) => button.evaluate((el) => getComputedStyle(el).color);
  const count = btn(/^공감 /);
  assert.equal(await first.getByRole("img", { name: /^공감 / }).count(), 0);
  assert.equal(await count.getAttribute("aria-pressed"), "false");
  assert.equal(await count.locator("svg").evaluate(el => getComputedStyle(el).fill), "none");
  assert.equal(await count.innerText(), "12");
  assert.equal(await count.locator("svg").count(), 1);
  await count.locator("svg").tap();
  await btn("공감 13").waitFor();
  assert.equal(await count.innerText(), "13");
  assert.equal(await count.getAttribute("aria-pressed"), "true");
  assert.equal(await count.locator("svg").evaluate(el => getComputedStyle(el).fill), "rgb(201, 43, 57)");
  await count.tap({ position: { x: 30, y: 22 } });
  await btn("공감 12").waitFor();
  assert.equal(await count.innerText(), "12");
  if (process.env.NEXT_PUBLIC_VILLAGE_LIBRARY_SAVE !== "0") {
    assert.equal(await textColor(btn(/서재에 담기/)), "rgb(21, 18, 14)");
    await btn(/서재에 담기/).tap();
    assert.equal(await textColor(btn("책 보기")), "rgb(21, 18, 14)");
    const reveal = await btn("책 보기").boundingBox();
    const bookmark = await btn("북마크 추가").boundingBox();
    assert.equal(reveal.x + reveal.width, bookmark.x);
    await btn("책 보기").tap();
    const out = await page.evaluate(() => window.out);
    assert.deepEqual(
      out.find((m) => m.type === "daylight.notes.save.v1").payload,
      posts[0].entry,
    );
    assert.equal(out.at(-1).type, "daylight.notes.reveal.v1");
  } else {
    assert.equal(await btn(/서재에 담기|책 보기/).count(), 0);
  }
  await btn("더보기").tap();
  await btn("작성자 차단").waitFor();
  await btn("이 글 숨기기").waitFor();
  await checkMenu(first);
  assert.equal(await btn(/수정|삭제|신고/).count(), 0);
  for (const width of [320, 375, 390, 430, 744]) {
    await page.setViewportSize({ width, height: 844 });
    await checkActionRow(first, ["이 글 숨기기", "작성자 차단", "취소"]);
    assert(await first.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  }
  await page.setViewportSize({ width: 390, height: 844 });
  if (process.env.VILLAGE_SHOTS) {
    await first.screenshot({ path: process.env.VILLAGE_SHOTS + "/reader-actions.png" });
  }
  await btn("작성자 차단").tap();
  await first.getByText(/차단을 해제할 수 없어요/).waitFor();
  await checkActionRow(first, ["취소", "작성자 차단"]);
  if (process.env.VILLAGE_SHOTS) {
    await first.screenshot({ path: process.env.VILLAGE_SHOTS + "/reader-confirm.png" });
  }
  await btn("취소").tap();
  assert.equal(await btn("더보기").getAttribute("aria-expanded"), "false");
  assert.deepEqual(calls, ["session", "heart", "heart"]);
  const reason = page.locator("main textarea");
  const publish = page.getByRole("button", { name: "게시하기" });
  const publishColors = () => publish.evaluate((button) => {
    const strip = getComputedStyle(button.firstElementChild);
    return [getComputedStyle(button).opacity, strip.backgroundColor, strip.color];
  });
  for (const [index, { entry }] of posts.entries()) {
    await page.setViewportSize({ width: [390, 375, 320][index], height: 752 });
    await page.evaluate((book) => { window.selectedBook = book; }, entry);
    await page.getByRole("button", { name: "책 추천하기" }).tap();
    const editor = page.locator("main section").last();
    await editor.locator("textarea").waitFor();
    assert.doesNotMatch(await editor.innerText(), /개인 감상문과 독서 기록/);
    assert.match(await editor.innerText(), /0 \/ 120/);
    const checkCover = async () => {
      if (entry.book.itemId === 3) {
        assert.equal(await editor.locator("img").count(), 0);
        return;
      }
      const image = editor.locator('img[data-loaded="true"]');
      await image.waitFor();
      assert.equal(await image.getAttribute("src"), entry.book.coverUrl);
    };
    await checkCover();
    assert.equal(await reason.inputValue(), "");
    assert(await publish.isDisabled());
    const emptyColors = await publishColors();
    assert.deepEqual(emptyColors, ["1", "rgb(21, 18, 14)", "rgb(250, 247, 239)"]);
    await reason.fill("가".repeat(121));
    assert(await publish.isDisabled());
    await reason.fill("다시 읽고 싶은 한 권이에요.");
    assert(await publish.isEnabled());
    assert.deepEqual(await publishColors(), emptyColors);
    assert.deepEqual(await editor.locator("form button").allTextContents(), ["취소", "게시하기"]);
    assert.doesNotMatch(await editor.innerText(), /미리보기|초안/);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (process.env.VILLAGE_SHOTS)
      await page.screenshot({ path: process.env.VILLAGE_SHOTS + "/editor-" + index + ".png", fullPage: true });
    await page.getByRole("button", { name: index === 1 ? "닫기" : "취소" }).tap();
  }
  assert.deepEqual(calls.slice(3), ["lookup", "lookup", "lookup"]);
  await page.evaluate((book) => { window.selectedBook = book; }, posts[0].entry);
  await page.getByRole("button", { name: "책 추천하기" }).tap();
  assert.equal(await reason.inputValue(), "");
  await reason.fill("겨울에 읽기 좋아요.");
  await publish.tap();
  const verify = page.getByRole("button", { name: "등록 확인" });
  await verify.waitFor();
  assert(await reason.isDisabled());
  await verify.tap();
  const created = items.filter({ hasText: "겨울에 읽기 좋아요." });
  await more(created).tap();
  await created.getByRole("button", { name: "수정" }).tap();
  assert.equal(await reason.inputValue(), "겨울에 읽기 좋아요.");
  await reason.fill("겨울마다 다시 읽어요.");
  await page.getByRole("button", { name: "저장", exact: true }).tap();
  await page.getByText("겨울마다 다시 읽어요.").waitFor();
  assert.deepEqual(calls.slice(6), ["lookup", "publish", "status", "edit"]);
  await page.evaluate((book) => { window.selectedBook = book; }, posts[1].entry);
  await page.getByRole("button", { name: "책 추천하기" }).tap();
  await reason.fill("계속 생각나는 문장이 있어요.");
  await publish.evaluate((button) => {
    button.click();
    button.click();
  });
  await page.getByText("계속 생각나는 문장이 있어요.").waitFor();
  assert.deepEqual(calls.slice(10), ["lookup", "publish"]);
  await page.getByRole("button", { name: "내 추천", exact: true }).tap();
  await page.locator('nav button[aria-current="page"]').filter({ hasText: "내 추천" }).waitFor();
  const edited = items.filter({ hasText: "겨울마다 다시 읽어요." });
  const remove = edited.getByRole("button", { name: "삭제", exact: true });
  await more(edited).tap();
  await remove.tap();
  await edited.getByText(/서재의 책은 남아요/).waitFor();
  await checkActionRow(edited, ["취소", "삭제"]);
  await checkMenu(edited);
  await edited.getByRole("button", { name: "취소" }).tap();
  assert.deepEqual(calls.slice(12), ["list"]);
  await more(edited).tap();
  await remove.tap();
  await edited.getByText(/서재의 책은 남아요/).waitFor();
  await remove.tap();
  await edited.waitFor({ state: "detached" });
  assert.deepEqual(calls.slice(12), ["list", "remove"]);
  await page.reload();
  await count.waitFor();
  const mark = btn(/^북마크 /);
  const controls = () => page.locator("main button").evaluateAll((buttons) =>
    buttons.map((b) => [b.disabled, getComputedStyle(b).opacity]),
  );
  const baseline = await controls();
  const checkPending = async (pending) => {
    const expected = structuredClone(baseline);
    for (const button of pending) {
      const index = await button.evaluate((b) => [...document.querySelectorAll("main button")].indexOf(b));
      expected[index] = [true, "1"];
    }
    assert.deepEqual(await controls(), expected);
  };
  // Hold both requests. A stale heart response must not revert the bookmark.
  hold.heart = Promise.withResolvers();
  hold.bookmark = Promise.withResolvers();
  await count.evaluate((b) => { b.click(); b.click(); });
  await btn("공감 13").waitFor();
  await checkPending([count]);
  await mark.tap();
  await btn("북마크 해제").waitFor();
  await checkPending([count, mark]);
  hold.bookmark.resolve();
  await first.locator('button[aria-label="북마크 해제"]:enabled').waitFor();
  await checkPending([count]);
  hold.heart.resolve();
  await first.locator('button[aria-label="공감 13"]:enabled').waitFor();
  assert.equal(await mark.getAttribute("aria-pressed"), "true");
  await checkPending([]);
  assert.deepEqual(calls.slice(-3), ["session", "heart", "bookmark"]);

  // A failed bookmark rolls back only that button, even if a like changed.
  hold.bookmark = Promise.withResolvers();
  await mark.tap();
  await btn("북마크 추가").waitFor();
  await checkPending([mark]);
  await count.tap();
  await first.locator('button[aria-label="공감 12"]:enabled').waitFor();
  hold.bookmark.resolve("fail");
  await first.locator('button[aria-label="북마크 해제"]:enabled').waitFor();
  assert.equal(await count.getAttribute("aria-pressed"), "false");
  await checkPending([]);
  await page.getByRole("alert").filter({ hasText: /다시 시도/ }).waitFor();
  delete hold.bookmark;
  await mark.tap();
  await first.locator('button[aria-label="북마크 추가"]:enabled').waitFor();
  assert.equal(await page.locator("main [role=alert]").count(), 0);
  assert.equal(await page.evaluate(() => window.out.some(m => m.type === "daylight.notes.draft.v1")), false);
  await btn("더보기").tap();
  await checkMenu(first);
  await btn("이 글 숨기기").tap();
  const tab = name => page.getByRole("button", {name, exact:true});
  await tab("숨긴 글").tap();
  await tab("숨김 해제").waitFor();
  assert.equal(await items.count(), 1);
  await tab("숨김 해제").tap();
  await page.getByText("숨긴 글이 없어요.").waitFor();
  await tab("전체").tap();
  await count.waitFor();
  assert.equal(hidden, false);
  assert.deepEqual(errors, []);
  console.log(
    "PASS: Village nickname, grapheme, anonymity, owner and reader menus, layout, like, library settings, direct posting, cancellation, lost response, editing and confirmed deletion",
  );
} finally {
  await browser.close();
}
