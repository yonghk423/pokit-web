import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";

const origin = process.env.POKIT_MCP_ORIGIN ?? "http://localhost:3000";
const scenarios = [
  { id: "empty_query", width: 320, query: "" },
  { id: "filtered_search", width: 390, query: "독서" },
  { id: "special_characters", width: 768, query: "POKIT & 검색 + 2026" },
];

async function getReview(scenario) {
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
      params: {
        name: "open_pokit_archive_review",
        arguments: { scenario: scenario.id, viewportWidth: scenario.width },
      },
    }),
  });
  assert.equal(response.status, 200);
  const { result, error } = await response.json();
  assert.ok(result?.structuredContent, JSON.stringify(error ?? result));
  return result.structuredContent;
}

const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
});
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 950 } });
  for (const scenario of scenarios) {
    const review = await getReview(scenario);
    for (const [kind, url] of [
      ["live", review.liveReviewUrl],
      ["Storybook", review.storybookReviewUrl],
    ]) {
      const { pathname, hash } = new URL(url);
      await page.goto(new URL(pathname + hash, origin).href);
      const iframe = page.locator("#review-viewer iframe");
      const frame = iframe.contentFrame();
      const search = frame.getByRole("searchbox");
      const reset = frame.getByRole("link", { name: "검색 초기화" });
      await expect(search).toHaveValue(scenario.query, { timeout: 30_000 });
      await expect(frame.locator("[data-pokit-pin-marker=true]")).toBeVisible();
      await expect(page.getByText("공유한 요소에 핀을 표시했어요.")).toBeVisible();
      await expect.poll(() => search.evaluate(() => window.innerWidth)).toBe(scenario.width);

      if (!scenario.query) {
        await expect(reset).toHaveCount(0);
        await frame.locator("label").filter({ hasText: /^검색$/ }).click();
        await expect(search).toBeFocused();
        await search.press("Tab");
        await frame.getByRole("button", { name: "검색", exact: true }).press("Shift+Tab");
        await expect(search).toBeFocused();
        assert.equal(await search.evaluate((input) => input.matches(":focus-visible")), true);
      } else {
        const conditions = () => search.evaluate((input) =>
          Object.fromEntries(new FormData(input.form)),
        );
        assert.deepEqual(await conditions(), {
          q: scenario.query, category: "Routine", sort: "oldest",
        });
        const submittedQuery = scenario.id === "filtered_search" ? "사진" : scenario.query;
        await search.fill(submittedQuery);
        if (kind === "live") {
          await Promise.all([
            page.waitForEvent("framenavigated", {
              predicate: (child) => child.parentFrame() === page.mainFrame()
                && new URL(child.url()).searchParams.get("q") === submittedQuery,
            }),
            search.press("Enter"),
          ]);
        } else {
          await search.press("Enter");
        }
        await expect(search).toHaveAttribute("value", submittedQuery);
        assert.deepEqual(await conditions(), {
          q: submittedQuery, category: "Routine", sort: "oldest",
        });
        const resetUrl = new URL(await reset.getAttribute("href"), origin);
        assert.equal(resetUrl.searchParams.get("q"), null);
        assert.equal(resetUrl.searchParams.get("category"), "Routine");
        assert.equal(resetUrl.searchParams.get("sort"), "oldest");
        await reset.click();
        await expect(search).toHaveValue("", { timeout: 15_000 });
        await expect(reset).toHaveCount(0);
        assert.deepEqual(await conditions(), { q: "", category: "Routine", sort: "oldest" });
      }
      await page.getByLabel("건의 내용").fill("검색 입력을 검토했습니다.");
      await expect(page.getByRole("button", { name: "문서로 정리" })).toBeEnabled();
      console.log(`Verified ${kind} / ${scenario.id} / ${scenario.width}px`);
    }
  }
} finally {
  await browser.close();
}
