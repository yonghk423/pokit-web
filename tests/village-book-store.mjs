// Run against a local dev server. Intercept the product navigations before they leave the browser.
import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = new URL(process.argv[2] || "http://localhost:3000").origin;
assert(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
const posts = [
  ["yes24", 252513, "설국", "가와바타 야스나리", "https://www.yes24.com/product/goods/252513"],
  ["apple-books", 1486577298, "小王子", "聖修伯里", "https://books.apple.com/us/book/%E5%B0%8F%E7%8E%8B%E5%AD%90/id1486577298"],
  ["apple-books", 101, "星の王子さま", "著者", "https://books.apple.com/jp/book/test/id101?l=ja"],
  ["apple-books", 102, "測試", "作者", "https://books.apple.com/tw/book/id102"],
  ["apple-books", 103, "Unmatched", "A", "https://books.apple.com/us/book/id104"],
  ["apple-books", 104, "Unknown", "A", "https://example.com/us/book/id104"],
  ["yes24", 0, "Invalid", "A", ""],
  ["apple-books", 105, "Unavailable", "A", "https://books.apple.com/jp/book/id105"],
].map(([source, itemId, title, author, link]) => ({
  id: String(itemId), likes: 1, nickname: "Leaf", reason: "추천해요.",
  createdAt: new Date().toISOString(), mine: false, version: 1,
  entry: { source, book: { itemId, title, author, link } },
}));
posts.push({ ...posts[2], id: "duplicate-edition" });
const browser = await chromium.launch();
try {
  for (const app of [true, false]) {
    const page = await browser.newPage({ locale: "ko-KR", viewport: { width: 320, height: 800 } });
    page.setDefaultTimeout(15000);
    const errors = [], navigations = [], lookups = [];
    const saving = app && process.env.NEXT_PUBLIC_VILLAGE_LIBRARY_SAVE !== "0";
    let unavailable = false;
    const checks = [], groups = [];
    const pendingFeed = Promise.withResolvers();
    if (!saving) pendingFeed.resolve();
    let batch = { json: { items: [
      { itemId: 1486577298, country: "us" }, { itemId: 101, country: "us" },
      { itemId: 102, country: "tw" },
    ] } };
    let availability = (route, itemId) => route.fulfill({
      json: { itemId, country: itemId === 102 ? "tw" : "us" },
    });
    page.on("pageerror", e => errors.push(e.message));
    page.on("popup", () => errors.push("unexpected popup"));
    if (app) await page.addInitScript(() => {
      window.sent = [];
      window.receive = (action, requestId, payload) => window.dispatchEvent(new MessageEvent("message", {
        data: JSON.stringify({ type: "daylight.notes." + action + ".v1", viewId: "test", requestId, payload }),
      }));
      window.ReactNativeWebView = {
        postMessage(raw) {
          const packet = JSON.parse(raw);
          window.sent.push(packet);
          if (packet.type === "daylight.notes.ready.v1")
            window.receive("init", packet.requestId, { locale: "ko", code: "mock", features: ["reveal"] });
          if (packet.type === "daylight.notes.save.v1")
            window.receive("saved", packet.requestId, { result: window.nextSave || "added" });
        },
      };
    });

    await page.route("**/*", route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== base) {
        if (!request.isNavigationRequest()) return route.abort();
        navigations.push([url.href, request.frame() === page.mainFrame()]);
        return route.fulfill({ status: 204 });
      }
      if (url.pathname.startsWith("/api/library-notes/v1/"))
        return route.fulfill({ json: { mode: "on", csrf: "mock", nickname: "Leaf", posts, hasMore: false } });
      if (!url.pathname.startsWith("/api/")) return route.continue();
      const { operation, query, country } = Object.fromEntries(url.searchParams);
      if (operation === "app-availability") {
        groups.push(query);
        return pendingFeed.promise.then(() => route.fulfill(batch));
      }
      if (url.pathname === "/api/library-books" && operation === "availability") {
        // Strict Mode may start and abort the same request before mounting again.
        if (checks.at(-1)?.[0] !== Number(query)) checks.push([Number(query), country]);
        if (unavailable) return route.fulfill({ status: 502, json: { error: "provider_error" } });
        return availability(route, Number(query));
      }
      lookups.push([url.pathname, operation, query, country]);
      if (unavailable) return route.fulfill({ status: 502, json: { error: "provider_error" } });
      if (operation !== "detail") return route.fulfill({ json: { text: "section-" + operation } });
      return route.fulfill({ json: { items: [{
        itemId: Number(query), description: "<b>소개 " + query + "</b>", pubDate: "2021-08-01",
      }] } });
    });
    await page.goto(base + "/app/village", { waitUntil: "domcontentloaded" });
    const cards = page.locator("article");
    await cards.last().waitFor();
    const expected = process.env.NEXT_PUBLIC_VILLAGE_STORE_LINKS !== "0" ? [
      "https://www.yes24.com/product/goods/252513",
      "https://books.apple.com/us/book/id1486577298",
      "https://books.apple.com/us/book/id101", // Japanese source, verified in the US.
      "https://books.apple.com/tw/book/id102",
    ] : [];
    assert.equal(await cards.count(), posts.length);
    assert.equal(await cards.getByRole("link").count(), 0);
    assert.deepEqual(navigations, []);
    assert.deepEqual(lookups, []);
    assert.deepEqual(checks, []);
    assert.equal(page.url(), base + "/app/village");
    const modal = page.getByRole("dialog");
    const triggers = cards.locator('button[aria-haspopup="dialog"]');
    assert.equal(await triggers.count(), posts.length);
    const add = node => node.getByRole("button", { name: /서재에 담기/ });
    if (saving) {
      // The preflight has not finished. Both surfaces stay hidden, but details are usable.
      assert.equal(await add(cards).count(), 2); // YES24 fixtures only
      await triggers.nth(2).click();
      await modal.getByText("소개 101").waitFor();
      assert.equal(await add(modal).count(), 0);
      assert.equal(await modal.getByRole("link").count(), 0);
      pendingFeed.resolve();
      await add(modal).waitFor();
      await modal.getByRole("button", { name: "닫기" }).click();
      await add(cards.nth(2)).waitFor();
      await add(cards.last()).waitFor();
      assert.equal(await add(cards.nth(7)).count(), 0);
      assert.equal(await cards.nth(7).getByRole("button", { name: "북마크 추가" }).count(), 1);
      await triggers.nth(7).click();
      await modal.getByText("소개 105").waitFor();
      assert.equal(await add(modal).count(), 0);
      assert.equal(await modal.getByRole("link").count(), 0);
      await modal.getByRole("button", { name: "닫기" }).click();
    }
    for (const [i, country] of [undefined, "us", "jp", "tw"].entries()) {
      const { itemId, title } = posts[i].entry.book;
      // Both the cover and the title belong to the same preview button.
      await triggers.nth(i).locator(i % 2 ? "b" : ":scope > span:first-child").click();
      await modal.getByText("소개 " + itemId).waitFor();
      assert.equal(await modal.locator("h2").innerText(), title);
      assert.deepEqual(lookups.at(-1), [
        country ? "/api/library-books" : "/api/pokitstory-books", "detail", String(itemId), country,
      ]);
      const href = expected[i];
      const link = modal.getByRole("link");
      if (href) await link.waitFor();
      assert.equal(await link.count(), href ? 1 : 0);
      if (href) {
        assert.equal(await link.getAttribute("href"), href);
        assert.equal(await link.getAttribute("target"), null);
        assert.equal(await link.getAttribute("rel"), "noreferrer");
        assert.match(await link.innerText(), country ? /Apple Books에서 책 보기/ : /YES24에서 책 보기/);
        const request = page.waitForRequest(req => req.url() === href && req.isNavigationRequest());
        await link.click();
        await request;
        assert.equal(navigations.length, i + 1);
        assert.equal(await modal.isVisible(), true);
      }
      assert.equal(await modal.getByRole("button", { name: "서재에 담기" }).count(), saving ? 1 : 0);
      assert(await modal.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
      if (!country) {
        for (const [name, section] of [["목차", "content"], ["저자 소개", "author"]]) {
          await modal.getByRole("button", { name: new RegExp(name) }).click();
          await modal.getByText("section-" + section).waitFor();
        }
        await page.keyboard.press("Escape");
      } else if (app && i === 1) {
        await page.evaluate(() => window.receive("back", "test_back", {}));
        assert.equal(await page.evaluate(() => window.sent.at(-1).payload.result), "handled");
      } else {
        await modal.getByRole("button", {name: "닫기"}).click();
      }
      await modal.waitFor({ state: "detached" });
      await page.waitForFunction(() => document.activeElement?.matches('button[aria-haspopup="dialog"]'));
    }
    const requests = lookups.length;
    for (const i of [4, 5, 6]) {
      await triggers.nth(i).click();
      await modal.waitFor();
      assert.equal(await modal.getByRole("link").count(), 0);
      if (i < 6) {
        await modal.getByText("등록된 정보가 없습니다.").waitFor();
        assert.equal(lookups.length, requests);
      }
      await modal.getByRole("button", { name: "닫기" }).click();
    }
    if (saving) assert.deepEqual(groups, ["1486577298,101,102,105"]);
    assert.deepEqual(checks, !app && expected.length ? [[1486577298, undefined], [101, undefined], [102, undefined]] : []);
    if (!app && expected.length) {
      // Even a complete source description must not enable an unchecked purchase.
      for (const result of [
        { itemId: 101, country: null }, { itemId: 101, country: "kr" },
        { itemId: 102, country: "us" }, { itemId: 101, country: "jp/../us" },
      ]) {
        const pending = Promise.withResolvers();
        availability = route => pending.promise.then(() => route.fulfill({ json: result }));
        const checked = page.waitForResponse(r => r.url().includes("operation=availability"));
        await triggers.nth(2).click();
        await modal.getByText("소개 101").waitFor();
        const link = modal.getByRole("link");
        assert.equal(await link.count(), 0);
        assert.equal(await modal.getByRole("button", { name: "서재에 담기" }).count(), saving ? 1 : 0);
        pending.resolve();
        await (await checked).finished();
        await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
        if (!app && result.country === "kr") {
          assert.equal(await link.getAttribute("href"), "https://books.apple.com/kr/book/id101");
        } else {
          assert.equal(await link.count(), 0);
        }
        await modal.getByRole("button", { name: "닫기" }).click();
      }
    }
    unavailable = true;
    await triggers.nth(1).click();
    await modal.getByText("정보를 불러오지 못했습니다.").waitFor();
    assert.equal(await modal.locator("h2").innerText(), posts[1].entry.book.title);
    if (app && expected.length) assert.equal(await modal.getByRole("link").getAttribute("href"), expected[1]);
    else assert.equal(await modal.getByRole("link").count(), 0);
    await modal.getByRole("button", {name: "닫기"}).click();
    if (app) assert.equal(await page.evaluate(() => window.sent.some(m => /\.(save|reveal)\./.test(m.type))), false);
    if (saving) {
      // A confirmed cross-market save keeps the edition ID and uses the verified store.
      unavailable = false;
      await triggers.nth(2).click();
      await add(modal).click();
      await modal.getByRole("button", { name: "담았어요" }).waitFor();
      assert.equal(await modal.getByRole("button", { name: "책 보기" }).count(), 0);
      await modal.getByRole("button", { name: "닫기" }).click();
      const view = cards.nth(2).getByRole("button", { name: "책 보기" });
      await view.click();
      await modal.getByText("소개 101").waitFor();
      assert.equal(await modal.locator("h2").innerText(), posts[2].entry.book.title);
      assert(await modal.getByRole("button", { name: "담았어요" }).isDisabled());
      await modal.getByRole("button", { name: "닫기" }).click();
      await page.waitForFunction(() => document.activeElement?.textContent === "책 보기");
      const appleMessages = await page.evaluate(() => window.sent.filter(m => /\.(save|reveal)\./.test(m.type)));
      assert.equal(appleMessages.length, 1);
      assert.equal(appleMessages[0].type, "daylight.notes.save.v1");
      assert.deepEqual(appleMessages[0].payload, {
        ...posts[2].entry, book: { ...posts[2].entry.book, link: "https://books.apple.com/us/book/id101" },
      });

      // The reverse path shares retry, duplicate and reveal state too.
      unavailable = false;
      await page.evaluate(() => { window.nextSave = "storage_error"; });
      await cards.nth(0).getByRole("button", { name: /서재에 담기/ }).click();
      await cards.nth(0).getByRole("button", { name: "다시 시도" }).waitFor();
      await triggers.nth(0).click();
      await page.evaluate(() => { window.nextSave = "exists"; });
      await modal.getByRole("button", { name: "다시 시도" }).click();
      await modal.getByRole("button", { name: "책 보기" }).click();
      await modal.waitFor({ state: "detached" });
      const messages = await page.evaluate(() => window.sent.filter(m => /\.(save|reveal)\./.test(m.type)));
      assert.equal(messages.length, 4);
      assert.deepEqual(messages[2].payload, posts[0].entry);
      assert.equal(messages[3].payload.requestId, messages[2].requestId);
      await cards.nth(0).getByRole("button", { name: "책 보기" }).waitFor();
    } else {
      assert.equal(await cards.getByRole("button", { name: /서재에 담기|책 보기/ }).count(), 0);
    }
    await page.locator("main select").selectOption("ja");
    assert.equal(await cards.getByRole("link").count(), 0);
    await triggers.nth(0).click();
    await modal.getByText("この本について").waitFor();
    if (expected[0]) {
      assert.equal(await modal.getByRole("link", { name: "YES24で見る" }).getAttribute("href"), expected[0]);
    }
    assert.deepEqual(navigations, expected.map(href => [href, true]));
    if (saving) {
      for (batch of [
        { json: { items: [] } },
        { json: { items: [{ itemId: 101, country: "kr" }, { itemId: 900, country: "us" }] } },
        { status: 502, json: { error: "provider_error" } },
      ]) {
        const checked = page.waitForResponse(r => r.url().includes("operation=app-availability"));
        await page.reload({ waitUntil: "domcontentloaded" });
        await (await checked).finished();
        await triggers.nth(2).click();
        await modal.getByText("소개 101").waitFor();
        assert.equal(await modal.getByRole("link").count(), 0);
        assert.equal(await add(modal).count(), 0);
        await page.keyboard.press("Escape");
        await modal.waitFor({ state: "detached" });
        assert.equal(await add(cards.nth(2)).count(), 0);
        assert.equal(await add(cards.nth(0)).count(), 1);
      }
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log("PASS: Village feed and dialog availability, pending and failed lookups, localized saves, in-place Apple preview, YES24 reveal");
} finally {
  await browser.close();
}
