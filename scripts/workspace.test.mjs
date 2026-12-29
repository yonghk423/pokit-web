import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const {
  examples,
  template,
  asText,
  briefSchema,
} = require("../src/lib/ai/brief.ts");
const { catalog } = require("../src/design-system/catalog.ts");
const { shareHash, readShare } = require("../src/lib/ai/share.ts");

test("The bundled examples round-trip in a fragment and reference real web components", () => {
  for (const ex of examples) {
    const plan = template(ex.request);
    assert.deepEqual(plan, ex.plan);
    const hash = shareHash(plan);
    assert.deepEqual(readShare(hash), plan);
    assert.equal(new URL("https://example.org/ko/ai-infra" + hash).search, "");
    assert.match(asText(plan), /QA 체크리스트/);
  }
  for (const [name, [, , file]] of Object.entries(catalog)) {
    const src = readFileSync(
      new URL("../src/components/" + file + ".tsx", import.meta.url),
      "utf8",
    );
    assert.ok(src.includes("export function " + name + "("));
  }
});

test("Custom templates, long input, and untrusted shared documents", () => {
  const custom = template("검색어를 저장하고 싶어요 🪴".repeat(35));
  assert.ok(briefSchema.safeParse(custom).success);
  assert.deepEqual(readShare(shareHash(custom)), custom);
  assert.ok(custom.reuse.includes("ArticlesArchiveSearch"));
  assert.throws(() => readShare(shareHash({ ...custom, reuse: ["Unknown"] })));
  assert.throws(() => readShare(shareHash({ ...custom, screens: [] })));
  assert.throws(() => readShare("#brief=" + "!".repeat(70000)));
});

test("Generation, limits, feedback privacy and dashboard authorization", async (t) => {
  Object.assign(process.env, {
    WORKSPACE_SUPABASE_URL: "https://db.invalid",
    WORKSPACE_SUPABASE_SERVICE_KEY: "test-only",
    WORKSPACE_ADMIN_TOKEN: "admin-test-local-only-00000",
    WORKSPACE_N8N_TOKEN: "workflow-test",
    WORKSPACE_GENERATE_URL: "https://test.invalid/generate",
    WORKSPACE_FEEDBACK_URL: "https://test.invalid/feedback",
  });
  const { POST } = require("../src/app/api/ai/route.ts");
  const events = [],
    notifications = [];
  let quota = 2,
    calls = 0;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    if (url.includes("rpc/pokit_claim_notification_v3"))
      return Response.json([]);
    if (url.includes("rpc/pokit_reserve_generation"))
      return Response.json(quota-- > 0);
    if (url.includes("/pokit_workspace_events")) {
      if (init.method === "GET") return Response.json(events);
      if (init.method === "PATCH") {
        assert.match(url, /kind=eq.feedback&id=eq./);
        assert.deepEqual(JSON.parse(init.body), { review_status: "reviewing" });
        return Response.json([{ id: crypto.randomUUID() }]);
      }
      events.push(JSON.parse(init.body));
      return new Response(null, { status: 201 });
    }
    assert.equal(init.headers["X-Workspace-Token"], "workflow-test");
    if (url.endsWith("/feedback")) {
      notifications.push(JSON.parse(init.body));
      return Response.json({ ok: true });
    }
    assert.equal(url, "https://test.invalid/generate");
    assert.match(JSON.parse(init.body).instructions, /ArticleCard/);
    calls++;
    return Response.json({
      plan: calls === 1 ? JSON.stringify(examples[0].plan) : "invalid",
    });
  });
  const send = (data, headers = {}) =>
    POST(
      new Request("http://internal/api/ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          host: "example.com",
          origin: "https://example.com",
          ...headers,
        },
        body: JSON.stringify(data),
      }),
    );
  const ai = {
    action: "generate",
    request: "기밀이 없는 웹 기능 아이디어",
    useTemplate: false,
  };
  assert.equal(
    (await send(ai, { origin: "https://invalid.test" })).status,
    403,
  );
  assert.equal((await send({ ...ai, request: "a".repeat(801) })).status, 400);
  assert.equal((await send({ ...ai, request: "" })).status, 400);
  assert.equal(
    (
      await send(
        { ...ai, request: "a".repeat(9000) },
        { "content-length": "9000" },
      )
    ).status,
    413,
  );
  assert.equal((await (await send(ai)).json()).mode, "ai");
  assert.equal((await send(ai)).status, 502);
  assert.equal((await send(ai)).status, 429);
  assert.equal(calls, 2);
  assert.equal(
    (await (await send({ ...ai, useTemplate: true })).json()).mode,
    "template",
  );
  assert.ok(!JSON.stringify(events).includes(ai.request));
  const feedback = {
    action: "feedback",
    mode: "shared",
    rating: 5,
    role: "기획",
    comment: "피드백 예시",
    target: "search-design",
  };
  assert.equal((await send({ ...feedback, rating: 9 })).status, 400);
  assert.equal((await send(feedback)).status, 200);
  assert.equal(events.at(-1).review_target, "search-design");
  assert.equal(events.at(-1).review_status, "received");
  assert.equal(notifications[0].target, undefined);
  assert.equal((await send({ ...feedback, target: "invalid" })).status, 400);
  const change = {
    action: "status",
    id: crypto.randomUUID(),
    status: "reviewing",
  };
  assert.equal((await send(change)).status, 401);
  assert.equal(
    (
      await send(change, {
        Authorization: "Bearer " + process.env.WORKSPACE_ADMIN_TOKEN,
      })
    ).status,
    200,
  );
  assert.equal(notifications.length, 1);
  assert.equal(notifications[0].comment, undefined);
  assert.equal((await send({ action: "stats" })).status, 401);
  const stats = await send(
    { action: "stats" },
    { Authorization: "Bearer " + process.env.WORKSPACE_ADMIN_TOKEN },
  );
  assert.equal(stats.headers.get("cache-control"), "no-store");
  assert.equal((await stats.json()).events.at(-1).comment, feedback.comment);
  const suggestion = {
    action: "suggest",
    target: "general",
    role: "선택 안 함",
    comment: "새 기능을 제안합니다.",
  };
  assert.equal((await send({ ...suggestion, comment: "  " })).status, 400);
  assert.equal((await send(suggestion)).status, 200);
  assert.equal(events.at(-1).review_target, "general");
  assert.equal(events.at(-1).rating, undefined);
  assert.equal(notifications.at(-1).comment, undefined);
  assert.equal(events.at(-1).share_suggestion, false);
  assert.equal((await send({ ...feedback, shareWithSlack: true })).status, 400);
  process.env.WORKSPACE_SLACK_WEBHOOK =
    "https://hooks.slack.com/services/test-only";
  try {
    assert.equal(
      (await send({ ...suggestion, shareWithSlack: true })).status,
      200,
    );
    assert.equal(events.at(-1).share_suggestion, true);
  } finally {
    delete process.env.WORKSPACE_SLACK_WEBHOOK;
  }
});

test("Connected browsers open admin directly, with no access from a public URL or other origin", async (t) => {
  const { NextRequest } = require("next/server");
  const { createHash, randomBytes } = require("node:crypto");
  const old = { ...process.env };
  t.after(() => {
    process.env = old;
  });
  const proof = randomBytes(32).toString("base64url");
  Object.assign(process.env, {
    VERCEL: "1",
    WORKSPACE_SUPABASE_URL: "https://db.invalid",
    WORKSPACE_SUPABASE_SERVICE_KEY: "test-only",
    ANALYTICS_LINK_HASH: createHash("sha256").update(proof).digest("hex"),
  });
  delete process.env.WORKSPACE_ADMIN_TOKEN;
  const { POST } = require("../src/app/api/analytics/admin/route.ts");
  const { linkAccess, rememberLink } = require("../src/lib/analytics/link.ts");
  const origin = "https://www.pokitstory.com";
  const request = (data, extra = {}, path = "/api/analytics/admin") =>
    new NextRequest(origin + path, {
      method: "POST",
      headers: {
        host: "www.pokitstory.com",
        origin,
        "sec-fetch-site": "same-origin",
        "x-vercel-forwarded-for": "192.0.2.10",
        "content-type": "application/json",
        ...extra,
      },
      body: JSON.stringify(data),
    });
  const stats = { action: "stats" };
  const auth = { authorization: "Bearer " + proof };
  const access = await linkAccess(
    request({ action: "view" }, auth, "/api/analytics"),
  );
  const saved = await rememberLink(Response.json({}), access.key);
  const cookie = saved.headers.get("set-cookie").split(";")[0];
  const id = crypto.randomUUID();
  const change = { action: "status", id, status: "reviewing" };
  let updates = 0;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    if (url.startsWith("https://api.github.com/")) return Response.json([]);
    assert.match(
      url,
      /^https:\/\/db\.invalid\/rest\/v1\/pokit_workspace_events\?/,
    );
    if (init.method === "PATCH") {
      updates++;
      assert.deepEqual(JSON.parse(init.body), { review_status: "reviewing" });
      return Response.json([{ id }]);
    }
    assert.equal(init.method, "GET");
    return Response.json([{ id }]);
  });
  for (const action of ["stats", "status", "design-list", "design-share"])
    assert.equal((await POST(request({ action }))).status, 401);
  assert.equal((await POST(request(stats, auth))).status, 401);
  assert.equal(
    (await POST(request(stats, { cookie: cookie + "x" }))).status,
    401,
  );
  assert.equal(
    (await POST(request(change, { cookie, origin: "https://example.com" })))
      .status,
    403,
  );
  assert.equal(
    (await POST(request(change, { cookie, "sec-fetch-site": "cross-site" })))
      .status,
    403,
  );
  assert.equal(
    (await POST(request({ action: "run" }, { cookie }))).status,
    400,
  );
  assert.equal(
    (
      await POST(
        request(
          {
            action: "design-share",
            number: 1,
            sha: "a".repeat(40),
            approved: false,
          },
          { cookie },
        ),
      )
    ).status,
    400,
  );
  assert.equal(updates, 0);
  const result = await POST(request(stats, { cookie }));
  assert.equal(result.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await result.json(), { events: [{ id }] });
  assert.equal((await POST(request(change, { cookie }))).status, 200);
  assert.equal(updates, 1);
  assert.equal(
    (await POST(request({ action: "design-list" }, { cookie }))).status,
    200,
  );
  delete process.env.ANALYTICS_LINK_HASH;
  assert.equal((await POST(request(stats, { cookie }))).status, 401);
});

test("Direct generation uses the Responses API schema and rejects refusals", async (t) => {
  const { generateBrief } = require("../src/lib/ai/openai.ts");
  let content = [
    { type: "output_text", text: JSON.stringify(examples[0].plan) },
  ];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(url, "https://api.openai.com/v1/responses");
    const body = JSON.parse(init.body);
    assert.equal(body.store, false);
    assert.equal(body.text.format.strict, true);
    assert.equal(body.text.format.schema.additionalProperties, false);
    assert.ok(
      body.text.format.schema.properties.reuse.items.enum.includes(
        "ArticleCard",
      ),
    );
    return Response.json({
      status: "completed",
      output: [{ type: "message", content }],
    });
  });
  assert.deepEqual(
    await generateBrief("웹 검색 개선", "test"),
    examples[0].plan,
  );
  content = [{ type: "refusal" }];
  await assert.rejects(generateBrief("웹 검색 개선", "test"));
});

test("Slack retry only operates on leased rows and never exposes comments", async (t) => {
  process.env.WORKSPACE_SLACK_WEBHOOK =
    "https://hooks.slack.com/services/test-only";
  process.env.WORKSPACE_RETRY_TOKEN = "test-retry-token-only-0000000";
  const { POST } = require("../src/app/api/ai/notify/route.ts");
  const run = (token) =>
    POST(
      new Request("https://example.com/api/ai/notify", {
        method: "POST",
        headers: { Authorization: "Bearer " + token },
      }),
    );
  let attempts = 0,
    confirmed = 0;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    if (url.includes("rpc/pokit_claim_notification"))
      return Response.json([
        {
          id: "testid",
          role: "기획",
          comment: "private",
          mode: "ai",
          rating: 4,
        },
      ]);
    if (url === process.env.WORKSPACE_SLACK_WEBHOOK) {
      assert.ok(!init.body.includes("private"));
      assert.ok(
        init.body.includes("https://www.pokitstory.com/ko/ai-infra/admin"),
      );
      return ++attempts === 1
        ? new Response("try again", { status: 503 })
        : new Response("ok");
    }
    assert.equal(init.method, "PATCH");
    assert.match(url, /id=eq.testid$/);
    assert.deepEqual(JSON.parse(init.body), { slack_due_at: null });
    confirmed++;
    return new Response(null, { status: 204 });
  });
  assert.equal((await run("bad")).status, 401);
  assert.equal(attempts, 0);
  assert.equal((await run(process.env.WORKSPACE_RETRY_TOKEN)).status, 502);
  assert.equal(confirmed, 0);
  assert.deepEqual(
    await (await run(process.env.WORKSPACE_RETRY_TOKEN)).json(),
    { delivered: true },
  );
  assert.equal(confirmed, 1);
});

test("Only disclosed suggestions are posted as plain text to Slack, including retries", async (t) => {
  const { deliverNotification } = require("../src/lib/ai/store.ts");
  const suggestion = "검색 개선 <!channel> <@U123> *제안*";
  const row = {
    id: "example",
    mode: "shared",
    role: "기획",
    rating: null,
    review_target: "search-design",
    suggestion,
  };
  let payload;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    if (url.endsWith("rpc/pokit_claim_notification_v3"))
      return Response.json([row]);
    if (init.method === "PATCH") return new Response(null, { status: 204 });
    assert.equal(url, process.env.WORKSPACE_SLACK_WEBHOOK);
    payload = JSON.parse(init.body);
    return new Response("ok");
  });
  await deliverNotification();
  assert.deepEqual(payload.blocks[2].text, {
    type: "plain_text",
    text: suggestion,
    emoji: false,
  });
  assert.match(payload.blocks[1].fields[0].text, /매거진 검색 · 디자인/);
  assert.ok(!payload.text.includes(suggestion));
  row.suggestion = null;
  await deliverNotification();
  assert.equal(payload.blocks, undefined);
});

test("Storybook suggestions wait for n8n and retain the original on quota exhaustion", async (t) => {
  const { POST } = require("../src/app/api/ai/route.ts");
  const { POST: notify } = require("../src/app/api/ai/notify/route.ts");
  process.env.WORKSPACE_OPENAI_KEY = "test-only";
  let event,
    slack,
    calls = 0;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    if (url.endsWith("rpc/pokit_reserve_generation"))
      return Response.json(calls === 0);
    if (url.includes("api.openai.com")) {
      calls++;
      const payload = JSON.parse(init.body);
      assert.equal(payload.store, false);
      assert.equal(payload.text.format.name, "product_suggestion");
      return Response.json({
        status: "completed",
        output: [
          {
            type: "message",
            content: [
              {
                type: "output_text",
                text: JSON.stringify({
                  title: "검색",
                  problem: "미기재",
                  request: "필터 추가",
                  benefit: "미기재",
                }),
              },
            ],
          },
        ],
      });
    }
    if (url.endsWith("rpc/pokit_claim_notification_v3"))
      return Response.json([
        {
          ...event,
          id: "test",
          suggestion: event.comment,
          document: event.suggestion_document,
        },
      ]);
    if (url.endsWith("pokit_workspace_events")) {
      event = JSON.parse(init.body);
      return new Response(null, { status: 201 });
    }
    if (url.includes("hooks.slack.com")) {
      slack = JSON.parse(init.body);
      return new Response("ok");
    }
    if (init.method === "PATCH") return new Response(null, { status: 204 });
    throw new Error("Unexpected endpoint");
  });
  const send = () =>
    POST(
      new Request("https://example.com/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "suggest",
          target: "search",
          role: "기획",
          comment: "필터가 필요합니다",
          shareWithSlack: true,
          formatWithAI: true,
        }),
      }),
    );
  assert.equal((await (await send()).json()).formatted, true);
  assert.equal(slack, undefined);
  assert.ok(event.slack_due_at);
  const res = await notify(
    new Request("https://example.com/api/ai/notify", {
      method: "POST",
      headers: { Authorization: "Bearer " + process.env.WORKSPACE_RETRY_TOKEN },
    }),
  );
  assert.deepEqual(await res.json(), { delivered: true });
  assert.match(slack.blocks[2].text.text, /개선 요청 · 필터 추가/);
  assert.match(slack.blocks[3].text.text, /필터가 필요합니다/);
  assert.equal((await (await send()).json()).formatted, false);
  assert.equal(event.comment, "필터가 필요합니다");
  assert.equal(calls, 1);
  delete process.env.WORKSPACE_OPENAI_KEY;
});

test("Pinned feedback queues only the confirmed AI document and restores its exact share link", async (t) => {
  const { POST } = require("../src/app/api/ai/route.ts");
  const { POST: notify } = require("../src/app/api/ai/notify/route.ts");
  const { readUiPin, uiPinPath } = require("../src/lib/ai/ui-pin.ts");
  const pin = {
    page: "/ko/articles",
    path: [0, 1, 4],
    tag: "button",
    label: "검색",
    width: 390,
    state: "q=%EC%82%AC%EC%A7%84&view=list",
  };
  const comment = "모바일에서 검색 버튼을 누르기 쉽게 높이를 늘려 주세요.";
  process.env.WORKSPACE_OPENAI_KEY = "test-ui-key";
  const previousVercel = process.env.VERCEL;
  process.env.VERCEL = "1";
  t.after(() => {
    delete process.env.WORKSPACE_OPENAI_KEY;
    if (previousVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = previousVercel;
  });
  let queued;
  let posted;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    if (url.endsWith("rpc/pokit_reserve_generation"))
      return Response.json(true);
    if (url.startsWith("https://api.openai.com/")) {
      return Response.json({
        status: "completed",
        output: [
          {
            type: "message",
            content: [
              {
                type: "output_text",
                text: JSON.stringify({
                  title: "모바일 검색 버튼",
                  problem: "누르기 어렵습니다.",
                  request: "버튼 높이 확대 <!channel>",
                  benefit: "미기재",
                }),
              },
            ],
          },
        ],
      });
    }
    if (url.endsWith("pokit_workspace_events?on_conflict=id")) {
      assert.equal(init.headers.Prefer, "resolution=ignore-duplicates");
      queued ??= JSON.parse(init.body);
      return new Response(null, { status: 201 });
    }
    if (url.endsWith("rpc/pokit_claim_notification_v3")) {
      return Response.json([
        {
          ...queued,
          suggestion: queued.comment,
          document: queued.suggestion_document,
        },
      ]);
    }
    if (init.method === "PATCH") return new Response(null, { status: 204 });
    assert.equal(url, process.env.WORKSPACE_SLACK_WEBHOOK);
    posted = JSON.parse(init.body);
    return new Response("ok");
  });
  const send = (body) =>
    POST(
      new Request("https://example.com/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-vercel-forwarded-for": "192.0.2.41" },
        body: JSON.stringify(body),
      }),
    );
  const preview = await (
    await send({ action: "ui-draft", pin, comment })
  ).json();
  assert.equal(preview.canSend, true, preview.error);
  assert.match(preview.document, /버튼 높이 확대/);
  assert.equal(queued, undefined);
  const { document, id, expires, signature } = preview;
  const confirmation = {
    action: "ui-send",
    pin,
    comment,
    document,
    id,
    expires,
    signature,
  };
  assert.equal(
    (await send({ ...confirmation, document: "바꾼 내용" })).status,
    403,
  );
  assert.equal(queued, undefined);
  assert.deepEqual(await (await send(confirmation)).json(), { queued: true });
  assert.deepEqual(await (await send(confirmation)).json(), { queued: true });
  assert.equal(queued.id, id);
  assert.equal(posted, undefined);
  assert.deepEqual(readUiPin(queued.suggestion_document.split("\n")[0]), pin);
  const result = await notify(
    new Request("https://example.com/api/ai/notify", {
      method: "POST",
      headers: { Authorization: "Bearer " + process.env.WORKSPACE_RETRY_TOKEN },
    }),
  );
  assert.deepEqual(await result.json(), { delivered: true });
  assert.deepEqual(posted.blocks[0], {
    type: "header",
    text: { type: "plain_text", text: "모바일 검색 버튼", emoji: false },
  });
  assert.deepEqual(
    posted.blocks.slice(2, 8).map((block) => block.elements?.[0].text ?? block.text.text),
    ["현재 문제", "누르기 어렵습니다.", "개선 요청", "버튼 높이 확대 <!channel>", "기대 효과", "미기재"],
  );
  assert.equal(posted.blocks[5].text.type, "plain_text");
  assert.ok(posted.blocks[8].text.text.includes(uiPinPath(pin)));
  assert.equal(posted.blocks[9].type, "divider");
  assert.equal(posted.blocks[10].elements[0].text, "건의 원문");
  assert.equal(posted.blocks[11].text.text, comment);
});
