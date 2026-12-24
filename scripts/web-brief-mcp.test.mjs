import assert from "node:assert/strict";
import test from "node:test";
import { readUiPin } from "../src/lib/ai/ui-pin.ts";

const live = process.env.POKIT_MCP_ORIGIN;
const endpoint = new URL("/api/mcp/web-brief", live ?? "http://localhost:3000");
const route = live
  ? null
  : await import("../src/app/api/mcp/web-brief/route.ts");
const send = (body, headers = {}) => {
  const request = new Request(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      ...headers,
    },
    body,
  });
  return route ? route.POST(request) : fetch(request);
};

async function rpc(method, params = {}) {
  const response = await send(
    JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  );
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  return response.json();
}

async function call(name, args) {
  return rpc("tools/call", { name, arguments: args });
}

test("Initialize stateless MCP and discover the four read-only tools", async () => {
  const { result } = await rpc("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "pokit-test", version: "1.0.0" },
  });
  assert.equal(result.serverInfo.name, "pokit-web-design-system");
  assert.equal(result.serverInfo.version, "1.1.0");
  const notice = await send(
    JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }),
  );
  assert.equal(notice.status, 202);
  const list = await rpc("tools/list");
  assert.deepEqual(
    list.result.tools.map((tool) => tool.name),
    [
      "find_pokit_components",
      "get_pokit_design_tokens",
      "trace_pokit_color_impact",
      "open_pokit_archive_review",
    ],
  );
  for (const tool of list.result.tools) {
    assert.equal(tool.annotations.readOnlyHint, true);
    assert.equal(tool.annotations.destructiveHint, false);
    assert.equal(tool.annotations.openWorldHint, false);
  }
});

test("Trace published color usage through component imports and measure proposed contrast", async () => {
  const trace = async (args) =>
    (await call("trace_pokit_color_impact", args)).result.structuredContent;
  const result = await trace({
    token: "button-surface",
    proposedHex: "#181a2e",
  });
  assert.equal(result.publishedHex, "#E3E2DF");
  assert.equal(result.archiveTextContrast[0].ratio, 1);
  assert.equal(result.archiveTextContrast[0].meetsNormalTextAA, false);
  assert.match(
    result.designSystemUrl,
    /design-system\?token=button-surface&hex=181a2e/i,
  );
  assert.equal(
    result.directCount + result.indirectCount,
    result.affected.length,
  );
  const search = result.affected.find(
    ({ id }) => id === "ArticlesArchiveSearch",
  );
  assert.deepEqual(search.path, ["PillButton", "ArticlesArchiveSearch"]);
  assert.match(
    search.storybookUrl,
    /\/storybook\/index.html\?path=\/docs\/.+--docs$/,
  );
  const brand = await trace({ token: "brand" });
  assert.deepEqual(brand.archiveTextContrast, []);
  assert.deepEqual(
    brand.affected.find(({ id }) => id === "RelatedArticles").path,
    [
      "ArticleDisplayTitle",
      "ArticleCard",
      "ArticleSectionCarousel",
      "RelatedArticles",
    ],
  );
  const unused = await trace({ token: "tertiary-light" });
  assert.deepEqual(unused.affected, []);
  for (const args of [
    { token: "brand", proposedHex: "url(example)" },
    { token: "unknown" },
    { token: "green", proposedHex: "#555555" },
  ]) {
    const invalid = await call("trace_pokit_color_impact", args);
    assert.ok(invalid.error || invalid.result?.isError);
  }
});

test("List eight published components and filter by ID or Korean text", async () => {
  const all = await call("find_pokit_components", {});
  assert.equal(all.result.structuredContent.matches.length, 8);
  for (const component of all.result.structuredContent.matches) {
    assert.match(
      component.storybookUrl,
      /^https:\/\/www\.pokitstory\.com\/storybook\//,
    );
  }
  const exact = await call("find_pokit_components", { query: "PillButton" });
  assert.deepEqual(
    exact.result.structuredContent.matches.map((component) => component.id),
    ["PillButton"],
  );
  const korean = await call("find_pokit_components", { query: "검색창" });
  assert.ok(
    korean.result.structuredContent.matches.some(
      (component) => component.id === "ArticlesArchiveSearch",
    ),
  );
});

test("Return published tokens and handle unsupported inputs", async () => {
  for (const group of ["color", "breakpoint", "font"]) {
    const token = await call("get_pokit_design_tokens", { group });
    assert.equal(token.result.structuredContent.group, group);
    assert.ok(Object.keys(token.result.structuredContent.tokens).length > 0);
  }
  const unknown = await call("find_pokit_components", {
    query: "private_customer_database",
  });
  assert.deepEqual(unknown.result.structuredContent.matches, []);
  const invalid = await call("get_pokit_design_tokens", { group: "password" });
  assert.ok(invalid.error || invalid.result?.isError);
  const write = await call("delete_pokit_component", { id: "PillButton" });
  assert.ok(write.error || write.result?.isError);
});

test("Reject untrusted browser origins and oversized payloads", async () => {
  assert.equal(
    (await send("{}", { Origin: "https://test.invalid" })).status,
    403,
  );
  assert.equal(
    (await send(JSON.stringify({ data: "x".repeat(9000) }))).status,
    413,
  );
});

test("Open live and Storybook pins at the same search state and width", async () => {
  for (const [scenario, query, viewportWidth] of [
    ["empty_query", "", 320],
    ["filtered_search", "독서", 390],
    ["special_characters", "POKIT & 검색 + 2026", 1920],
  ]) {
    const { result, error } = await call("open_pokit_archive_review", {
      scenario,
      viewportWidth,
    });
    assert.ok(result?.structuredContent, JSON.stringify(error ?? result));
    const review = result.structuredContent;
    const comparison = new URL(review.comparisonUrl);
    assert.equal(comparison.pathname, "/ko/ai-infra/review");
    assert.equal(comparison.searchParams.get("scenario"), scenario);
    assert.equal(comparison.searchParams.get("width"), String(viewportWidth));
    assert.equal(review.startingState.query, query);
    assert.ok(review.checks.length >= 2);
    const pins = [review.liveReviewUrl, review.storybookReviewUrl].map(
      (value) => {
        const url = new URL(value);
        assert.equal(url.origin, "https://www.pokitstory.com");
        assert.equal(url.pathname, "/ko/ai-infra");
        assert.equal(url.search, "");
        const pin = readUiPin(url.hash);
        assert.equal(pin?.anchorId, "archive-search-input");
        assert.equal(pin.width, viewportWidth);
        const state = new URLSearchParams(pin.state);
        assert.equal(state.get("q") ?? "", query);
        assert.equal(state.get("category"), review.startingState.category);
        assert.equal(state.get("sort") ?? "newest", review.startingState.sort);
        return pin;
      },
    );
    assert.equal(pins[0].page, "/ko/articles");
    assert.equal(pins[1].story, "pokit-archive--browse");
    assert.equal(pins[0].state, pins[1].state);
  }
});

test("Reject arbitrary destinations, private input, and unsupported viewports", async () => {
  for (const args of [
    { scenario: "private_feedback", viewportWidth: 390 },
    { scenario: "filtered_search", viewportWidth: 319 },
    { scenario: "filtered_search", viewportWidth: 1921 },
    { scenario: "filtered_search", viewportWidth: 390.5 },
    {
      scenario: "filtered_search",
      viewportWidth: 390,
      url: "https://example.org",
    },
    {
      scenario: "filtered_search",
      viewportWidth: 390,
      comment: "private information",
    },
  ]) {
    const invalid = await call("open_pokit_archive_review", args);
    assert.ok(invalid.error || invalid.result?.isError);
  }
});
