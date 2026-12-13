import assert from "node:assert/strict";
import test from "node:test";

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

test("Initialize stateless MCP and discover two read-only tools", async () => {
  const { result } = await rpc("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "pokit-test", version: "1.0.0" },
  });
  assert.equal(result.serverInfo.name, "pokit-web-design-system");
  const notice = await send(
    JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }),
  );
  assert.equal(notice.status, 202);
  const list = await rpc("tools/list");
  assert.deepEqual(
    list.result.tools.map((tool) => tool.name),
    ["find_pokit_components", "get_pokit_design_tokens"],
  );
  for (const tool of list.result.tools)
    assert.equal(tool.annotations.readOnlyHint, true);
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
