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
  for (const scenario of scenarios) {
    const review = await callTool("open_pokit_archive_review", {
      scenario: scenario.id,
      viewportWidth: scenario.width,
    });
    const live = new URL(reviewUrl(review.liveReviewUrl));
    assert.equal(live.pathname, "/ko/articles");
    await page.setViewportSize({ width: scenario.width, height: 900 });
    await page.goto(live.href, { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("searchbox")).toHaveValue(scenario.query);
    console.log(`Verified live search / ${scenario.id} / ${scenario.width}px`);
  }
} finally {
  await browser.close();
}
