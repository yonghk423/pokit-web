import test from "node:test";
import assert from "node:assert/strict";
import {
  defaults,
  evidence,
  shift,
  delta,
  total,
} from "../src/lib/analytics/model.ts";
import { collect } from "../src/lib/analytics/google.ts";
import { brief } from "../src/lib/analytics/briefing.ts";
import { settingsSchema } from "../src/lib/analytics/service.ts";
import { imported } from "../src/lib/analytics/import.ts";
import { POST } from "../src/app/api/analytics/route.ts";
import { GET } from "../src/app/api/analytics/cron/route.ts";

const end = "2026-12-27";
const now = new Date("2026-12-29T01:00:00Z");
const token = Promise.resolve("test");
const values = (past, recent) => ({
  points: Array.from({ length: 56 }, (_, i) => ({
    date: shift(end, i - 55),
    value: i < 49 ? past : recent,
  })),
});
function data() {
  const settings = defaults();
  const search = {
    source: "search",
    property: "https://www.pokitstory.com/",
    zone: "America/Los_Angeles",
    success: now.toISOString(),
    checked: now.toISOString(),
    end,
    ranks: [],
    data: {
      clicks: values(40, 30),
      impressions: values(1000, 1000),
      ctr: values(4, 3),
    },
  };
  return {
    settings,
    snapshots: { search },
    reports: [],
    google: false,
    ai: false,
    scheduled: false,
  };
}
test("GA4 uses distinct period totals and never adds DAUs", () => {
  const app = { end, data: { appActive: values(22, 24) } };
  assert.equal(evidence(app, "appActive", 7).value, null);
  app.data.appActive.totals = { 7: [80, 70] };
  assert.equal(evidence(app, "appActive", 7).value, 80);
  assert.equal(evidence(app, "appActive", 1).value, 24);
});
test("percentage points, weighted impressions and missing values", () => {
  const { search } = data().snapshots;
  assert.equal(delta(evidence(search, "ctr", 7)), "-1%p");
  const points = search.data.ctr.points.slice(-2);
  points[0].value = 10;
  search.data.impressions.points.at(-2).value = 9000;
  assert.equal(total("ctr", points, search.data), 9.3);
  points[1].value = null;
  assert.equal(evidence(search, "ctr", 7).value, null);
  search.data.clicks = values(0, 1);
  assert.equal(evidence(search, "clicks", 7).change, null);
});
test("hidden metrics still support independent analysis and alerts", async () => {
  const board = data(),
    widget = board.settings.widgets.find((w) => w.id === "clicks");
  widget.visible = false;
  const first = await brief(board, undefined, now);
  assert.equal(first.notes[0].fact.value, 210);
  assert.equal(first.alerts.length, 1);
  widget.ai = false;
  const second = await brief(board, undefined, now);
  assert.equal(second.notes.length, 0);
  assert.equal(second.alerts.length, 1);
  widget.alert = false;
  assert.equal((await brief(board, undefined, now)).alerts.length, 0);
  assert.ok(settingsSchema.safeParse(board.settings).success);
  board.settings.widgets[0] = widget;
  assert.ok(!settingsSchema.safeParse(board.settings).success);
});
test("keep last success on failure and suppress alerts for stale and partial data", async () => {
  const board = data();
  const old = board.snapshots.search;
  assert.equal(
    (await brief(board, undefined, new Date("2027-01-10"))).alerts.length,
    0,
  );
  board.snapshots.search = await collect(
    "search",
    "",
    Promise.reject(new Error("private detail")),
    old,
  );
  assert.equal(board.snapshots.search.end, end);
  assert.ok(!board.snapshots.search.error.includes("private detail"));
  assert.equal((await brief(board, undefined, now)).alerts.length, 0);
  old.data.clicks.points.at(-2).value = null;
  assert.equal(
    (await brief({ ...board, snapshots: { search: old } }, undefined, now))
      .alerts.length,
    0,
  );
});
test("structured AI sees only aggregate facts, restricts followups and falls back on failure", async (t) => {
  const board = data();
  board.snapshots.search.ranks = [
    {
      title: "keywords",
      unit: "clicks",
      rows: [{ label: "private@example.com", value: 4 }],
    },
  ];
  const previous = process.env.WORKSPACE_OPENAI_KEY;
  process.env.WORKSPACE_OPENAI_KEY = "test";
  t.after(() => {
    if (previous) process.env.WORKSPACE_OPENAI_KEY = previous;
    else delete process.env.WORKSPACE_OPENAI_KEY;
  });
  const seen = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const body = JSON.parse(options.body);
    seen.push(body);
    if (url.endsWith("/responses")) {
      const notes = [
        {
          id: "clicks",
          highlight: "invalid",
          hypothesis: "제목 변경 영향일 수 있어요.",
          action: "검색어를 확인해 보세요.",
          dimension: "query",
        },
        {
          id: "appNew",
          highlight: "",
          hypothesis: "unsupported",
          action: "check",
          dimension: "country",
        },
      ];
      return Response.json({
        status: "completed",
        output: [
          {
            type: "message",
            content: [{ type: "output_text", text: JSON.stringify({ notes }) }],
          },
        ],
      });
    }
    return Response.json({ rows: [{ keys: ["term"], clicks: 3 }] });
  });
  const report = await brief(board, token, now);
  assert.ok(report.ai);
  assert.equal(report.notes.length, 1);
  assert.equal(report.notes[0].highlight, undefined);
  assert.equal(report.notes[0].detail.rows[0].value, 3);
  assert.ok(!seen[0].input.includes("private"));
  assert.equal(seen[0].store, false);
  assert.deepEqual(seen[1].dimensions, ["query"]);
  globalThis.fetch.mock.mockImplementation(async () => {
    throw new Error("timeout");
  });
  const fallback = await brief(board, token, now);
  assert.ok(!fallback.ai);
  assert.equal(fallback.notes[0].fact.value, 210);
});
test("GA read uses specific platform and labeled distinct ranges", async (t) => {
  t.mock.method(globalThis, "fetch", async (_, options) => {
    const body = JSON.parse(options.body);
    assert.equal(body.dimensionFilter.filter.stringFilter.value, "iOS");
    if (body.dateRanges.length === 4)
      return Response.json({
        rows: [0, 1, 2, 3].map((i) => ({
          dimensionValues: [{ value: "date_range_" + i }],
          metricValues: [{ value: String(100 + i) }],
        })),
      });
    if (body.dimensions[0].name !== "date") return Response.json({});
    return Response.json({
      metadata: { timeZone: "Asia/Seoul" },
      rows: [
        {
          dimensionValues: [{ value: "20261227" }],
          metricValues: [
            { value: "2" },
            { value: "1" },
            { value: "8" },
            { value: "3" },
          ],
        },
      ],
    });
  });
  const snapshot = await collect("app", "123456", token);
  assert.equal(snapshot.end, end);
  assert.deepEqual(snapshot.data.appActive.totals[28], [102, 103]);
  assert.equal(snapshot.data.appNew.points.at(-1).value, 1);
});
test("import allows only matching bounded metrics and no credentials", () => {
  const rows = [
    data().snapshots.search,
    ...["web", "app"].map((source) => ({
      source,
      property: "123456",
      checked: now.toISOString(),
      error: "No data",
      ranks: [],
      data: {},
    })),
  ];
  assert.ok(imported.safeParse(rows).success);
  rows[0].data.webNew = values(1, 2);
  assert.ok(!imported.safeParse(rows).success);
  delete rows[0].data.webNew;
  rows[0].private_key = "bad";
  assert.ok(!imported.safeParse(rows).success);
});
test("admin and cron secrets are not interchangeable and cross-site is blocked", async (t) => {
  const old = { ...process.env };
  t.after(() => {
    process.env = old;
  });
  const admin = "a".repeat(32),
    cron = "b".repeat(32);
  process.env.WORKSPACE_ADMIN_TOKEN = admin;
  process.env.CRON_SECRET = cron;
  const request = (value, extra = {}) =>
    new Request("https://example.com", {
      headers: { Authorization: "Bearer " + value, ...extra },
    });
  for (const response of [
    await POST(request(cron)),
    await GET(request(admin)),
    await POST(request("")),
  ]) {
    assert.equal(response.status, 401);
    assert.match(response.headers.get("Cache-Control"), /no-store/);
    assert.ok(!("snapshots" in (await response.json())));
  }
  assert.equal(
    (
      await POST(
        request(admin, { origin: "https://evil.example", host: "example.com" }),
      )
    ).status,
    403,
  );
  delete process.env.CRON_SECRET;
  assert.equal((await GET(request("undefined"))).status, 401);
});

test("one-click entry stays under the dashboard API path and can be revoked", async (t) => {
  const { NextRequest } = await import("next/server.js");
  const { createHash, randomBytes } = await import("node:crypto");
  const { linkAccess, rememberLink } =
    await import("../src/lib/analytics/link.ts");
  const old = { ...process.env };
  t.after(() => {
    process.env = old;
  });
  delete process.env.WORKSPACE_ADMIN_TOKEN;
  const entry = randomBytes(32).toString("base64url");
  process.env.ANALYTICS_LINK_HASH = createHash("sha256")
    .update(entry)
    .digest("hex");
  const origin = "https://www.pokitstory.com";
  const request = (extra = {}, action = "view") =>
    new NextRequest(origin + "/api/analytics", {
      method: "POST",
      headers: {
        host: "www.pokitstory.com",
        origin,
        "Content-Type": "application/json",
        ...extra,
      },
      body: JSON.stringify({ action }),
    });
  assert.equal((await POST(request({}, "run"))).status, 401);
  const authorization = "Bearer " + entry;
  assert.equal(
    await linkAccess(request({ authorization, origin: "https://example.com" })),
    undefined,
  );
  assert.equal(
    await linkAccess(request({ authorization: "Bearer " + "x".repeat(43) })),
    undefined,
  );
  const access = await linkAccess(request({ authorization }));
  assert.ok(access?.issue);
  const res = await rememberLink(Response.json({}), access.key);
  const saved = res.cookies.getAll()[0];
  assert.ok(saved.httpOnly && saved.secure && saved.sameSite === "strict");
  assert.equal(saved.path, "/api/analytics");
  assert.notEqual(saved.value, entry);
  const cookie = saved.name + "=" + saved.value;
  assert.equal((await linkAccess(request({ cookie }))).issue, false);
  assert.equal(await linkAccess(request({ cookie: cookie + "x" })), undefined);
  const locked = await rememberLink(Response.json({}), access.key, true);
  assert.equal(locked.cookies.getAll()[0].maxAge, 0);
  assert.equal((await GET(request({ authorization }))).status, 401);
  process.env.ANALYTICS_LINK_HASH = "a".repeat(64);
  assert.equal(await linkAccess(request({ cookie })), undefined);
});

test("Explorer selects search content, keeps missing dates and restricts paid AI", async () => {
  const { interpret, spikes } = await import("../src/lib/analytics/explore.ts");
  const { POST: explore } =
    await import("../src/app/api/analytics/explore/route.ts");
  const { NextRequest } = await import("next/server.js");
  const base = { source: "app", days: 7, view: "trend" };
  assert.deepEqual(
    interpret("최근 3개월 POKIT Story 검색 유입을 콘텐츠별로 비교해 줘", base),
    { days: 90, source: "search", view: "tree" },
  );
  assert.equal(interpret("최근 200일간 국가별 방문", base).days, 90);
  const points = [2, 2, 2, null, 2, 20, null].map((value, i) => ({
    date: shift(end, i),
    value,
  }));
  assert.deepEqual(spikes(points), [
    { date: points[5].date, value: 20, avg: 2 },
  ]);
  assert.deepEqual(spikes(points.slice(2)), []);
  assert.equal(
    (
      await explore(
        new NextRequest("https://www.pokitstory.com/api/analytics/explore", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...base, analyze: true }),
        }),
      )
    ).status,
    401,
  );
});

test("Public dashboard preserves aggregate data without IDs or operational settings", async () => {
  const { publicBoard } = await import("../src/lib/analytics/public.ts");
  const board = data();
  board.settings.app = "1234567";
  board.settings.widgets[0].threshold = 9876;
  board.snapshots.search.property = "private-id";
  board.snapshots.search.error = "private-error";
  const result = publicBoard(board);
  assert.equal(result.visitor, true);
  assert.equal(result.ai, false);
  assert.equal(result.settings.app, "");
  assert.notEqual(result.settings.widgets[0].threshold, 9876);
  assert.equal(result.snapshots.search.property, "");
  assert.ok(!JSON.stringify(result).includes("private-error"));
  assert.deepEqual(result.snapshots.search.data, board.snapshots.search.data);
  assert.equal(board.settings.app, "1234567");
});

test("Anonymous readers cannot change collection settings or trigger a paid run", async () => {
  for (const data of [
    { action: "save", settings: defaults() },
    { action: "run" },
    { action: "lock" },
  ]) {
    const response = await POST(
      new Request("https://www.pokitstory.com/api/analytics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    );
    assert.equal(response.status, 401);
  }
});

import { compare, sample, percent } from "../src/lib/analytics/growth/model.ts";
import { answer, mergeReports } from "../src/lib/analytics/growth/reports.ts";

test("GEO separates unmeasured answers, negative answers and repeat posts", () => {
  const post = { slug: "pokitstory-geo-daily-report-2026-12-02", body: [] };
  assert.equal(mergeReports([], [post, post]).length, 1);
  const fixed = ["미측정", "추천 없음", "추천 확인"].map((text) => ({
    google: answer(text),
  }));
  assert.deepEqual(sample({ fixed }, "google"), { yes: 1, n: 2, rate: 50 });
});

test("Search windows skip edit day, weight position and require coverage", () => {
  const daily = Object.fromEntries(
    [1, 2, 3, 4, 5].map((i) => [
      "2026-12-0" + i,
      { impressions: i, clicks: 1, position: i },
    ]),
  );
  const result = compare(daily, "2026-12-03", 2);
  assert.equal(result.complete, true);
  assert.equal(result.before.value.position, 5 / 3);
  assert.equal(result.after.value.impressions, 9);
  assert.equal(percent(result.after.value), 200 / 9);
  delete daily["2026-12-05"];
  assert.equal(compare(daily, "2026-12-03", 2).complete, false);
});

import { documentFor } from "../src/lib/analytics/sanity.ts";
import { combine, pending } from "../src/lib/analytics/growth/morning.ts";
test("Sanity analytics storage is namespaced and rejects arbitrary keys", () => {
  const row = documentFor({ id: "report:2026-12-29", payload: { value: 10 } });
  assert.equal(row._id, "infra.v1.report.2026-12-29");
  assert.throws(() => documentFor({ id: "drafts.home", payload: {} }));
});
test("morning records can arrive before publishing and never double-count a date", () => {
  const date = "2026-12-29",
    seo = [{ date }],
    logs = [
      { id: "status-geo:" + date, payload: "failed" },
      {
        id: "extra:" + date,
        payload: [{ question: "q", chat: false, google: null }],
      },
    ];
  const [early] = combine([], seo, logs);
  assert.equal(early.published, false);
  assert.deepEqual(early.runs, ["GEO 실패"]);
  const rows = combine([{ ...pending(date), published: true }], seo, logs);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].published, true);
  assert.equal(rows[0].extra[0].chat, false);
});

test("Historical changes stay separate from publication and coexist with daily observations", () => {
  const date = "2026-06-17",
    m = { date, title: "SEO", summary: "URL" };
  const [day] = combine([], [], [], [m]);
  assert.equal(day.historical, true);
  assert.equal(day.published, false);
  const rows = combine([{ ...pending(date), published: true }], [], [], [m]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].published, true);
  assert.equal(rows[0].milestone.title, "SEO");
});
test("No impressions do not invalidate the position for other days", () => {
  const r = compare(
    {
      "2026-06-17": { clicks: 0, impressions: 0, position: null },
      "2026-06-18": { clicks: 1, impressions: 2, position: 1.5 },
    },
    "2026-06-19",
    2,
  );
  assert.equal(r.before.value.position, 1.5);
});

import {
  evaluate,
  findGaps,
  nextPlan,
  answerQuestion,
} from "../src/lib/analytics/growth/strategy.ts";
test("Strategy uses a complete independent page window and only the intended next morning", () => {
  const date = "2026-12-01",
    key = date + ":7";
  const work = [
    {
      ...pending(date),
      published: true,
      updated: 1,
      guides: ["daylight-demo"],
    },
  ];
  const row = { clicks: 1, impressions: 50, position: 3 };
  const data = { site: { "2026-12-15": row }, guides: {}, work };
  assert.equal(evaluate(data).results[0].verdict, "기록 부족");
  const totals = { [key]: { before: row, after: { ...row, clicks: 3 } } };
  const e = evaluate(data, totals);
  assert.equal(e.results[0].verdict, "클릭 증가");
  assert.equal(e.results[1].verdict, "기간 대기");
  work.push({ ...work[0], date: shift(date, 1) });
  assert.equal(
    evaluate(data, totals).results.find((v) => v.date === date).verdict,
    "작업 겹침",
  );
  const plan = {
    date,
    target: shift(date, 1),
    week: { prev: row, now: totals[key].after },
    decision: {},
  };
  assert.equal(nextPlan([plan], shift(date, 1)), plan);
  assert.equal(nextPlan([plan], shift(date, 2)), undefined);
  assert.match(answerQuestion("7일 클릭", plan), /1 → 최근 7일 3/);
  assert.equal(
    findGaps(
      ["pokit", "secret@example.com", "123456789"].map((label) => ({
        ...row,
        label,
      })),
    ).length,
    1,
  );
});
test("Public requests cannot start a paid strategy evaluation", async () => {
  const api = await import("../src/app/api/analytics/strategy/route.ts");
  for (const method of ["GET", "POST"])
    assert.equal(
      (
        await api[method](
          new Request("https://www.pokitstory.com/api/analytics/strategy", {
            method,
          }),
        )
      ).status,
      401,
    );
});

import {
  groundPlan,
  measuredPlan,
} from "../src/lib/analytics/growth/strategy.ts";
test("First evaluation has no prior strategy or unsupported attribution", () => {
  const data = {
    previous: null,
    geo: [{}, { now: { measured: 42, yes: 0 } }],
    week: {
      now: { clicks: 9, impressions: 494 },
      prev: { clicks: 5, impressions: 425 },
    },
    opportunities: [],
    published: 6,
    evidence: [{ verdict: "작업 겹침" }],
  };
  const decision = measuredPlan(data);
  const plan = groundPlan({
    ...data,
    decision: { ...decision, change: "지난 전략과 동일", assessment: "성공" },
  });
  assert.match(plan.decision.change, /첫 평가/);
  assert.match(plan.decision.assessment, /근거는 아직 부족/);
  assert.equal(decision.choice, -1);
  assert.equal(decision.tactic, "measure");
});

import {
  snapshot,
  verifyGuide,
  verifySeo,
  verifyExtra,
} from "../src/lib/analytics/growth/audit.ts";
test("GEO checks actual first paragraphs and links, ignoring metadata-only changes", () => {
  const slug = "daylight-test",
    work = { published: true, guides: [slug], updated: 1 };
  const page = (text, url, rev) =>
    snapshot([
      {
        slug,
        _rev: rev,
        title: "title",
        body: [
          {
            children: [{ text, marks: ["x"] }],
            markDefs: [{ _key: "x", href: url }],
          },
        ],
      },
    ]);
  const old = page("기존 문장", "/a", 1);
  assert.equal(
    verifyGuide("answer", work, old, page("기존 문장", "/a", 2)).result,
    "different",
  );
  assert.equal(
    verifyGuide("answer", work, old, page("새로운 문장", "/a", 2)).result,
    "confirmed",
  );
  assert.equal(
    verifyGuide("links", work, old, page("새로운 문장", "/a", 2)).result,
    "partial",
  );
  assert.equal(
    verifyGuide("links", work, old, page("기존 문장", "/b", 2)).result,
    "confirmed",
  );
  assert.equal(
    verifyGuide("measure", { ...work, updated: 0 }, old, old).result,
    "partial",
  );
  assert.equal(
    verifyGuide("title", { ...work, published: false }, old, old).result,
    "unknown",
  );
  assert.doesNotMatch(JSON.stringify(old), /기존 문장/);
});
test("SEO needs dated keyword and page evidence and probes need seven separate observations", () => {
  const date = "2026-12-30",
    at = date + "T02:00:00Z";
  const row = { key: "pokit", clicks: 1, impressions: 20 };
  const data = {
    at,
    queries: [row],
    pairs: [{ ...row, key: "pokit · https://www.pokitstory.com/ko" }],
  };
  assert.equal(verifySeo("pokit", data, date).result, "confirmed");
  assert.equal(verifySeo("pokit", data, "2026-12-31").result, "unknown");
  assert.equal(
    verifySeo("pokit", { ...data, pairs: [] }, date).result,
    "partial",
  );
  const qs = Array.from({ length: 7 }, (_, i) => "q" + i);
  const sample = {
    observedDate: date,
    updatedAt: at,
    rows: qs.map((question) => ({
      question,
      status: "측정 완료",
      daylightRecommendation: "미추천",
      daylightOfficialSiteCitation: "없음",
      daylightAppStoreCitation: "없음",
    })),
  };
  assert.equal(verifyExtra(sample, date, qs).result, "confirmed");
  sample.rows[0].daylightAppStoreCitation = "미측정";
  assert.equal(verifyExtra(sample, date, qs).result, "partial");
  sample.rows[0].question = "changed";
  assert.equal(verifyExtra(sample, date, qs).result, "different");
});

import {
  allowedPath,
  inspect,
  maps,
} from "../src/lib/analytics/growth/inspection.ts";
import {
  outcomes,
  shouldPause,
  pathsFor,
  summarize,
} from "../src/lib/analytics/growth/agent.ts";
import { parseTools } from "../src/lib/analytics/growth/orchestrate.ts";
import { infraModel } from "../src/lib/ai/openai.ts";

test("Agent tools are bounded and neither inspection nor sitemap access accepts arbitrary destinations", async (t) => {
  assert.equal(infraModel, "gpt-6.2-sol");
  assert.deepEqual(
    parseTools(
      JSON.stringify({
        tools: [
          "webCountry",
          "webCountry",
          "appDevice",
          "appVersion",
          "searchCountry",
        ],
      }),
    ),
    ["webCountry", "appDevice", "appVersion"],
  );
  assert.throws(() => parseTools('{"tools":["publish"]}'));
  for (const bad of [
    "//evil.example",
    "/ko/app?x",
    "/studio",
    "/ko/articles/../infra",
    "/ko/articles/%2F",
  ])
    assert.equal(allowedPath(bad), false);
  const paths = pathsFor("2026-12-30", ["daylight-example", "../bad"]);
  assert.ok(paths.every(allowedPath));
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    if (opts.method === "POST") {
      assert.equal(
        JSON.parse(opts.body).inspectionUrl,
        "https://www.pokitstory.com/ko/app",
      );
      return Response.json({
        inspectionResult: {
          indexStatusResult: {
            verdict: "PASS",
            googleCanonical: "https://www.pokitstory.com/ko/app",
          },
        },
      });
    }
    return Response.json({
      sitemap: [
        { path: "https://www.pokitstory.com/sitemap.xml", errors: "1" },
        { path: "https://other.example/sitemap.xml" },
      ],
    });
  });
  assert.equal((await inspect("test", "/ko/app")).canonical, true);
  const r = await maps("test");
  assert.equal(r.length, 1);
  assert.equal(r[0].errors, 1);
});
test("AI payload excludes raw URLs and group names and approval requires an admin", async () => {
  const sample = summarize({
    decision: {},
    metrics: [],
    checks: [{ path: "/hidden", status: "PASS" }],
    traces: [
      {
        tool: "searchPages",
        rows: [{ label: "private", value: 1, before: 0 }],
      },
    ],
  });
  assert.doesNotMatch(JSON.stringify(sample), /hidden|private/);
  const api = await import("../src/app/api/analytics/agent/route.ts");
  for (const action of ["run", "inspect", "targets", "vote"])
    assert.equal(
      (
        await api.POST(
          new Request("https://www.pokitstory.com/api/analytics/agent", {
            method: "POST",
            body: JSON.stringify({ action }),
          }),
        )
      ).status,
      401,
    );
});
test("Two independent verified declines can pause an experiment, missing evidence cannot", () => {
  const rows = ["2026-12-01", "2026-12-12"].map((target) => ({
    target,
    decision: { action: "refresh" },
  }));
  const g = {
    audits: {},
    receipts: {},
    plans: [
      {
        evidence: rows.map((r) => ({
          date: r.target,
          days: 7,
          verdict: "클릭 감소",
          delta: -1,
        })),
      },
    ],
  };
  for (const r of rows) {
    g.audits["audit-geo:" + r.target] = { result: "confirmed" };
    g.receipts["receipt-geo:" + r.target] = "applied";
  }
  assert.equal(shouldPause(outcomes(g, rows), "refresh"), true);
  delete g.audits["audit-geo:2026-12-01"];
  assert.equal(shouldPause(outcomes(g, rows), "refresh"), false);
});

import {
  dailyActivity,
  activityKeys,
} from "../src/lib/analytics/growth/activity.ts";
test("KST activity orders records and separates reported execution from verification", () => {
  const day = "2026-12-30";
  const row = (key, payload, updated_at = "2026-12-30T00:20:00Z") => ({
    id: key + ":" + day,
    payload,
    updated_at,
  });
  const rows = [
    row("status-geo", "partial"),
    row("receipt-geo", "applied"),
    row("audit-geo", { result: "partial", facts: ["본문 보강"] }),
    row("status-extra", "running", "2026-12-29T15:00:00Z"),
    row("status-seo", "done", "2026-12-29T14:59:59Z"),
  ];
  const { entries } = dailyActivity(rows, day);
  assert.equal(entries.length, 2);
  assert.equal(entries[0].status, "진행 중");
  assert.equal(entries[1].status, "일부 완료 · 전략 반영 보고 · 일부 검증");
  assert.equal(entries[1].summary, "본문 보강");
  assert.equal(entries[1].attention, true);
  assert.ok(rows.every((r) => activityKeys(day).includes(r.id)));
});
test("activity omits unrecorded work and does not present rule fallback as AI", () => {
  const day = "2026-12-31";
  assert.deepEqual(dailyActivity([], day).entries, []);
  const [e] = dailyActivity(
    [
      {
        id: "report:" + day,
        updated_at: day + "T00:01:00Z",
        payload: { ai: false, notes: [] },
      },
    ],
    day,
  ).entries;
  assert.equal(e.status, "규칙 기반");
});
