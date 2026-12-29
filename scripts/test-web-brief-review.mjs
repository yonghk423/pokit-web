import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";

const origin = process.env.POKIT_MCP_ORIGIN ?? "http://localhost:3000";
const scenarios = [
  { id: "empty_query", width: 320, query: "" },
  { id: "filtered_search", width: 390, query: "독서" },
  { id: "special_characters", width: 768, query: "POKIT & 검색 + 2026" },
];

async function callTool(name, args) {
  const response = await fetch(new URL("/api/mcp/web-brief", origin), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name, arguments: args },
    }),
  });
  assert.equal(response.status, 200);
  const { result, error } = await response.json();
  assert.ok(result?.structuredContent, JSON.stringify(error ?? result));
  return result.structuredContent;
}

function reviewUrl(value) {
  const url = new URL(value);
  assert.equal(url.origin, "https://www.pokitstory.com");
  return new URL(url.pathname + url.search + url.hash, origin).href;
}

const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 950 },
  });
  const trace = await callTool("trace_pokit_color_impact", {
    token: "button-surface",
    proposedHex: "#181A2E",
  });
  await page.goto(reviewUrl(trace.designSystemUrl));
  await expect(page.getByText(/대비 부족/)).toBeVisible();
  await page.getByRole("button", { name: "brand 색상 적용" }).click();
  await expect(page.getByText(/AA 충족/)).toBeVisible();
  const compare = page.getByRole("link", { name: /운영 화면과 Storybook 비교/ });
  const hasCatalog = (await compare.count()) > 0;
  const passed = page.locator('[data-result="pass"]');
  if (hasCatalog) {
    await compare.click();
    await expect(passed).toHaveCount(7, { timeout: 30_000 });
    const liveInput = page
      .frameLocator('iframe[title^="운영"]')
      .getByRole("searchbox");
    await liveInput.fill("시작 조건 변경");
    await expect(page.locator('[data-check="query"]')).toHaveAttribute(
      "data-result",
      "fail",
    );
    await page.getByRole("button", { name: /다시 실행/ }).click();
    await expect(passed).toHaveCount(7, { timeout: 30_000 });
    const feedback = await page
      .getByRole("link", { name: /Storybook 시작 위치/ })
      .getAttribute("href");
    await page.goto(new URL(feedback, origin).href);
    await expect(
      page
        .frameLocator("#review-viewer iframe")
        .getByRole("button", { name: "검색", exact: true }),
    ).toHaveCSS("background-color", "rgb(168, 218, 220)", { timeout: 20_000 });
    await page.getByRole("button", { name: "UI 다시 선택" }).click();
    await expect(page.getByRole("button", { name: "선택 취소" })).toBeVisible();
    await page
      .frameLocator("#review-viewer iframe")
      .getByRole("button", { name: "검색", exact: true })
      .click();
    const moved = page.getByRole("link", { name: "검색 핀 링크 열기", exact: true });
    await expect(moved).toBeVisible();
    // The button has an independent hover token. Measure its resting surface.
    await page.mouse.move(0, 0);
    await page.goto(new URL(await moved.getAttribute("href"), origin).href);
    await page.reload();
    await expect(
      page
        .frameLocator("#review-viewer iframe")
        .getByRole("button", { name: "검색", exact: true }),
    ).toHaveCSS("background-color", "rgb(168, 218, 220)", { timeout: 20_000 });
    console.log(
      "Verified token impact, contrast warning, isolated preview, mismatch detection and feedback replay",
    );
  }
  for (const scenario of scenarios) {
    const review = await callTool("open_pokit_archive_review", {
      scenario: scenario.id,
      viewportWidth: scenario.width,
    });
    const pins = [["live", review.liveReviewUrl]];
    if (hasCatalog) {
      await page.goto(reviewUrl(review.comparisonUrl));
      await expect(passed).toHaveCount(7, { timeout: 30_000 });
      console.log(`Verified comparison / ${scenario.id} / ${scenario.width}px`);
      pins.push(["Storybook", review.storybookReviewUrl]);
    } else {
      assert.equal(review.comparisonUrl, undefined);
      assert.equal(review.storybookReviewUrl, undefined);
    }
    for (const [kind, url] of pins) {
      await page.goto(reviewUrl(url));
      const iframe = page.locator("#review-viewer iframe");
      const frame = iframe.contentFrame();
      const search = frame.getByRole("searchbox");
      const reset = frame.getByRole("link", { name: "검색 초기화" });
      await expect(search).toHaveValue(scenario.query, { timeout: 30_000 });
      await expect(frame.locator("[data-pokit-pin-marker=true]")).toBeVisible();
      await expect(
        page.getByText("공유한 요소에 핀을 표시했어요."),
      ).toBeVisible();
      await expect
        .poll(() => search.evaluate(() => window.innerWidth))
        .toBe(scenario.width);

      if (!scenario.query) {
        await expect(reset).toHaveCount(0);
        await frame
          .locator("label")
          .filter({ hasText: /^검색$/ })
          .click();
        await expect(search).toBeFocused();
        await search.press("Tab");
        await frame
          .getByRole("button", { name: "검색", exact: true })
          .press("Shift+Tab");
        await expect(search).toBeFocused();
        assert.equal(
          await search.evaluate((input) => input.matches(":focus-visible")),
          true,
        );
      } else {
        const conditions = () =>
          search.evaluate((input) =>
            Object.fromEntries(new FormData(input.form)),
          );
        assert.deepEqual(await conditions(), {
          q: scenario.query,
          category: "Routine",
          sort: "oldest",
        });
        const submittedQuery =
          scenario.id === "filtered_search" ? "사진" : scenario.query;
        await search.fill(submittedQuery);
        if (kind === "live") {
          await Promise.all([
            page.waitForEvent("framenavigated", {
              predicate: (child) =>
                child.parentFrame() === page.mainFrame() &&
                new URL(child.url()).searchParams.get("q") === submittedQuery,
            }),
            search.press("Enter"),
          ]);
        } else {
          await search.press("Enter");
        }
        await expect(search).toHaveAttribute("value", submittedQuery);
        assert.deepEqual(await conditions(), {
          q: submittedQuery,
          category: "Routine",
          sort: "oldest",
        });
        const resetUrl = new URL(await reset.getAttribute("href"), origin);
        assert.equal(resetUrl.searchParams.get("q"), null);
        assert.equal(resetUrl.searchParams.get("category"), "Routine");
        assert.equal(resetUrl.searchParams.get("sort"), "oldest");
        await reset.click();
        await expect(search).toHaveValue("", { timeout: 15_000 });
        await expect(reset).toHaveCount(0);
        assert.deepEqual(await conditions(), {
          q: "",
          category: "Routine",
          sort: "oldest",
        });
      }
      await page.getByLabel("건의 내용").fill("검색 입력을 검토했습니다.");
      await expect(
        page.getByRole("button", { name: "문서로 정리" }),
      ).toBeEnabled();
      console.log(`Verified ${kind} / ${scenario.id} / ${scenario.width}px`);
    }
  }
} finally {
  await browser.close();
}
