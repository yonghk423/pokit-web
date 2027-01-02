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
test("threshold alerts are independent of visibility and legacy AI flags are ignored", () => {
  const board = data(),
    widget = board.settings.widgets.find((w) => w.id === "clicks");
  widget.visible = false;
  widget.ai = true;
  const report = brief(board, now);
  assert.equal(report.alerts.length, 1);
  assert.equal(report.alerts[0].value, 210);
  assert.equal("notes" in report, false);
  assert.equal("ai" in settingsSchema.parse(board.settings).widgets[0], false);
  widget.alert = false;
  assert.equal(brief(board, now).alerts.length, 0);
  board.settings.widgets[0] = widget;
  assert.ok(!settingsSchema.safeParse(board.settings).success);
});
test("keep last success on failure and suppress alerts for stale and partial data", async () => {
  const board = data();
  const old = board.snapshots.search;
  assert.equal((await brief(board, new Date("2027-01-10"))).alerts.length, 0);
  board.snapshots.search = await collect(
    "search",
    "",
    Promise.reject(new Error("private detail")),
    old,
  );
  assert.equal(board.snapshots.search.end, end);
  assert.ok(!board.snapshots.search.error.includes("private detail"));
  assert.equal((await brief(board, now)).alerts.length, 0);
  old.data.clicks.points.at(-2).value = null;
  assert.equal(
    (await brief({ ...board, snapshots: { search: old } }, now)).alerts.length,
    0,
  );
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

test("Explorer selects search content, keeps missing dates and rejects retired analysis", async () => {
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
    410,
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
  assert.equal("ai" in result, false);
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
import {
  combine,
  mergeProbes,
  pending,
} from "../src/lib/analytics/growth/morning.ts";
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

test("an unmeasured extra run cannot hide the two answers in the same day's GEO report", () => {
  const date = "2026-12-30";
  const questions = Array.from({ length: 7 }, (_, i) => ({
    question: "질문 " + i,
    google: null,
    chat: null,
  }));
  const work = {
    ...pending(date),
    fixed: [{ ...questions[1], chat: true, google: false }],
    extra: questions.map((p, i) =>
      i === 0 || i === 3 ? { ...p, chat: false } : p,
    ),
  };
  const [yesterday, today] = combine(
    [work],
    [],
    [
      { id: "extra:2026-12-29", payload: questions },
      { id: "extra:" + date, payload: questions.toReversed() },
    ],
  );
  assert.deepEqual(sample(yesterday, "extra"), { yes: 0, n: 0, rate: null });
  assert.deepEqual(sample(today, "extra"), { yes: 0, n: 2, rate: 0 });
  assert.deepEqual(
    today.extra.filter((p) => p.chat === false).map((p) => p.question),
    ["질문 3", "질문 0"],
  );
  assert.equal(sample(today, "chat").yes, 1);
  assert.equal(sample(today, "google").n, 1);
  assert.equal(questions[0].chat, null);
  const task = dailyTasks({ seo: [] }, today).find((t) => t.job === "extra");
  assert.match(task.summary, /응답 2\/7개 · 추천 0회/);
  assert.match(task.description, /5개 질문/);
});

test("retries merge each engine separately and keep the measured answer once per question", () => {
  const before = [
    { question: "독서", google: false, chat: true },
    { question: "일기", google: true, chat: null },
  ];
  const retry = [
    { question: " 독서 ".normalize("NFD"), google: null, chat: false },
    { question: "독서", google: null, chat: null },
  ];
  const merged = mergeProbes(before, retry);
  assert.deepEqual(merged, [{ ...before[0], chat: false }, before[1]]);
  assert.deepEqual(mergeProbes(merged, retry), merged);
  assert.equal(before[0].chat, true);
  const changed = [
    { question: "독서 앱", google: null, chat: null },
    { ...before[1], chat: true, google: null },
  ];
  assert.deepEqual(mergeProbes(before, changed), [
    changed[0],
    { ...before[1], chat: true },
  ]);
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
  const actual = verifyGuide(
    "changes",
    work,
    old,
    page("새로운 문장", "/b", 2),
  );
  assert.equal(actual.result, "confirmed");
  assert.match(actual.facts[0], /링크 \+1/);
  assert.equal(verifyGuide("changes", work, old, old).result, "different");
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
import { pathsFor } from "../src/lib/analytics/growth/inspection.ts";
test("inspection and sitemap checks remain limited to public domains", async (t) => {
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

import {
  performance,
  performanceSeries,
} from "../src/lib/analytics/growth/model.ts";
test("KPI windows use recorded days and keep unknown search data separate from zero", () => {
  const g = {
    work: [],
    site: {
      "2026-12-01": { clicks: 3 },
      "2026-12-02": { clicks: 0 },
      "2026-12-03": { clicks: 4 },
      "2026-12-04": { clicks: 2 },
    },
  };
  assert.equal(performance(g, "clicks", "2026-12-04", 2).diff, 100);
  assert.equal(performance(g, "clicks", "2026-12-05", 2).now.value, null);
  assert.deepEqual(
    performanceSeries(g, "clicks", ["2026-12-02", "2026-12-05"]).map(
      (r) => r.value,
    ),
    [0, null],
  );
});
test("GEO cards count actual responses per engine, suppress incomplete deltas and exclude separate prompts", () => {
  const g = {
    site: {},
    work: [false, true].map((yes, i) => ({
      ...pending("2026-12-0" + (i + 1)),
      fixed: Array.from({ length: 6 }, () => ({ google: yes, chat: null })),
      extra: [{ chat: true }],
    })),
  };
  assert.equal(performance(g, "google", "2026-12-02", 1).diff, 100);
  assert.equal(performance(g, "chat", "2026-12-02", 1).now.value, null);
  g.work[1].fixed[0].google = null;
  const result = performance(g, "google", "2026-12-02", 1);
  assert.equal(result.now.value, 100);
  assert.equal(result.diff, null);
});
test("the dashboard schedules data collection only", async () => {
  const { readFile } = await import("node:fs/promises");
  const config = JSON.parse(
    await readFile(new URL("../vercel.json", import.meta.url), "utf8"),
  );
  assert.deepEqual(
    config.crons
      .filter((c) => c.path.startsWith("/api/analytics"))
      .map((c) => c.path),
    ["/api/analytics/cron"],
  );
});

test("legacy model output is not exposed to readers", async () => {
  const { publicBoard } = await import("../src/lib/analytics/public.ts");
  const board = data();
  board.reports = [
    {
      time: "2026-12-30T00:00:00Z",
      day: "2026-12-30",
      ai: true,
      notes: [{ hypothesis: "private" }],
      alerts: [],
    },
  ];
  const publicData = publicBoard(board);
  assert.deepEqual(Object.keys(publicData.reports[0]).sort(), [
    "alerts",
    "day",
    "time",
  ]);
});
test("dated morning statuses retain their Korean recording time in chronological order", () => {
  const date = "2026-12-30";
  const [w] = combine(
    [],
    [],
    [
      {
        id: "status-geo:" + date,
        payload: "partial",
        updated_at: date + "T00:14:00Z",
      },
      {
        id: "status-seo:" + date,
        payload: "done",
        updated_at: "2026-12-29T23:04:00Z",
      },
    ],
  );
  assert.deepEqual(w.runs, ["08:04 SEO 완료", "09:14 GEO 일부 완료"]);
});
test("URL inspection requires administrator access", async () => {
  const { POST } =
    await import("../src/app/api/analytics/growth/inspect/route.ts");
  const { NextRequest } = await import("next/server.js");
  const r = await POST(
    new NextRequest("https://www.pokitstory.com/api/analytics/growth/inspect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: "/ko/app" }),
    }),
  );
  assert.equal(r.status, 401);
});

import { collectTraffic } from "../src/lib/analytics/traffic.ts";

test("Story uses period uniques, retains early hours and ranks only public page paths", async (t) => {
  const row = (dimensions, ...metrics) => ({
    dimensionValues: dimensions.map((value) => ({ value })),
    metricValues: metrics.map((v) => ({ value: String(v) })),
  });
  t.mock.method(globalThis, "fetch", async (_, options) => {
    const body = JSON.parse(options.body);
    const filters = JSON.stringify(body.dimensionFilter);
    assert.match(filters, /platform.*web/);
    const store = filters.includes("daylight_store_click");
    if (store) {
      assert.match(filters, /orGroup/);
      assert.match(filters, /linkUrl.*id6762331629/);
    }
    const names = body.dimensions.map((d) => d.name).join(",");
    const result = { metadata: { timeZone: "Asia/Seoul" }, rows: [] };
    const period = "last180";
    const organic = filters.includes("Organic Search");
    if (names === "date") {
      assert.equal(body.metrics[0].name, "totalUsers");
      assert.deepEqual(
        body.dateRanges.map((r) => r.name),
        ["last1", "last30", "last90", "last180"],
      );
      assert.equal(body.dateRanges.at(-1).startDate, shift(end, -179));
      result.rows = [
        row(["20261226", period], 1),
        row(["20261227", period], 1),
      ];
      result.totals = [
        row(["RESERVED_TOTAL", period], store && organic ? 1 : 2),
      ];
    } else if (names === "countryId") result.rows = [row(["KR", period], 2)];
    else if (names === "countryId,date")
      result.rows = [row(["KR", "20261227"], 1)];
    else if (names === "countryId,hour") {
      assert.match(filters, /session_start/);
      result.rows = [
        row(["KR", "0", period], 1),
        row(["KR", "8", period], 4),
        row(["KR", "09", period], 2),
        row(["KR", "21", period], 3),
      ];
    } else if (names === "landingPage")
      result.rows = [
        row(["/ko/app?private=yes", period], 5),
        row(["/ko/admin/private", period], 30),
        row(["(not set)", period], 10),
      ];
    else if (names === "pagePath")
      result.rows = store
        ? [row([organic ? "/ko" : "/en", period], 1)]
        : [
            row(["/ko", period], 90, 5),
            row(["/ja", period], 20, 1),
            row(["/invalid", period], 60, 0),
          ];
    return Response.json(result);
  });
  const traffic = await collectTraffic("test", "123456", end);
  const w = traffic.windows[180];
  assert.equal(w.organicStore, 1);
  assert.equal(w.store, 2);
  assert.equal(w.daily.length, 180);
  assert.equal(w.daily[0].users, null);
  assert.equal(w.countries[0].daily[end], 1);
  assert.equal(w.countries[0].hours[8], 4);
  assert.equal(
    w.countries[0].hours.reduce((a, b) => a + b),
    10,
  );
  assert.equal(w.engagement[0].path, "/ja");
  assert.equal(w.frequent[0].value, 18);
  assert.equal(w.organicPages[0].path, "/ko");
  assert.equal(w.storePages[0].path, "/en");
  assert.deepEqual(w.landings, [{ path: "/ko/app", value: 5 }]);
  assert.doesNotMatch(JSON.stringify(traffic), /private|invalid|not set/);
});

test("limited traffic never becomes a zero-click report", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      metadata: { timeZone: "Asia/Seoul", subjectToThresholding: true },
    }),
  );
  await assert.rejects(
    collectTraffic("test", "123456", end),
    /Incomplete traffic/,
  );
});

function sourceFixture(t, limited = "") {
  const row = (dimensions, ...values) => ({
    dimensionValues: dimensions.map((value) => ({ value })),
    metricValues: values.map((v) => ({ value: String(v) })),
  });
  const key = "last180";
  t.mock.method(globalThis, "fetch", async (_, options) => {
    const report = JSON.parse(options.body);
    const dims = report.dimensions.map((d) => d.name).join(",");
    const filters = JSON.stringify(report.dimensionFilter);
    const store = filters.includes("daylight_store_click");
    const result = { metadata: { timeZone: "Asia/Seoul" }, rows: [] };
    if (dims === "date") {
      result.rows = [row(["20261227", key], store ? 2 : 20)];
      result.totals = [row(["RESERVED_TOTAL", key], store ? 2 : 20)];
    }
    if (dims.startsWith("sessionSource")) {
      assert.match(filters, /platform.*web/);
      if (store) assert.match(filters, /orGroup.*linkUrl.*6762331629/);
      if (limited === (store ? "clicks" : dims))
        result.metadata.subjectToThresholding = true;
      if (dims === "sessionSource") {
        assert.equal(report.dateRanges.length, 4);
        assert.deepEqual(
          report.metrics.map((m) => m.name),
          store
            ? ["totalUsers"]
            : [
                "totalUsers",
                "activeUsers",
                "sessions",
                "engagedSessions",
                "userEngagementDuration",
              ],
        );
        result.rows = store
          ? [row(["threads", key], 2), row(["chatgpt.com", key], 1)]
          : [
              "threads",
              "chatgpt.com",
              "www.perplexity.ai",
              "gemini.google.com",
              "notchatgpt.com",
              "(not set)",
              "(direct)",
              "private@example.org",
              "secret?code=abc",
              "127.0.0.1",
              "https://private.test",
            ].map((name) => row([name, key], 4, 3, 8, 5, 125));
      } else if (dims === "sessionSource,landingPage") {
        result.rows = [
          row(["threads", "/ko/app?token=secret", key], 3),
          row(["threads", "/ko/app", key], 2),
          row(["threads", "/ko/admin/private", key], 6),
          row(["chatgpt.com", "/en", key], 1),
        ];
      } else if (dims === "sessionSource,date") {
        assert.equal(report.dateRanges.length, 1);
        result.rows = ["20261226", "20261227"].map((day) =>
          store ? row(["threads", day], 2) : row(["threads", day], 4, 3),
        );
      }
    }
    return Response.json(result);
  });
}

test("site conversions use period users, separate source labels and safe landing pages", async (t) => {
  sourceFixture(t);
  const { windows } = await collectTraffic("test", "123456", end);
  const report = windows[180].referrals;
  assert.equal(report.limited, true);
  const sites = Object.fromEntries(report.sites.map((s) => [s.source, s]));
  const site = sites.threads;
  assert.deepEqual(
    [
      site.users,
      site.active,
      site.sessions,
      site.engaged,
      site.seconds,
      site.store,
    ],
    [4, 3, 8, 5, 125, 2],
  );
  assert.deepEqual(site.daily[end], { sessions: 4, users: 3 });
  assert.equal(site.dailyStore[end], 2);
  assert.equal(windows[180].store, 2);
  assert.deepEqual(site.landings, [{ path: "/ko/app", value: 5 }]);
  assert.deepEqual(sites["chatgpt.com"].landings, [{ path: "/en", value: 1 }]);
  for (const name of ["chatgpt.com", "www.perplexity.ai", "gemini.google.com"])
    assert.equal(sites[name].kind, "ai");
  assert.equal(sites["notchatgpt.com"].kind, "site");
  assert.equal(sites["notchatgpt.com"].store, 0);
  assert.equal(sites["(direct)"].kind, "direct");
  assert.equal(sites["(not set)"].kind, "unknown");
  assert.doesNotMatch(JSON.stringify(report), /private|secret|127\.0\.0/);
});

test("missing site click reports stay unknown without discarding Story data", async (t) => {
  sourceFixture(t, "clicks");
  const w = (await collectTraffic("test", "123456", end)).windows[180];
  assert.equal(w.store, 2);
  assert.ok(w.referrals.sites.length > 0);
  assert.ok(
    w.referrals.sites.every(
      (site) => site.store === null && site.dailyStore === null,
    ),
  );
});

test("restricted site data does not invalidate the aggregate traffic window", async (t) => {
  sourceFixture(t, "sessionSource");
  const w = (await collectTraffic("test", "123456", end)).windows[180];
  assert.equal(w.referrals, undefined);
  assert.equal(w.users, 20);
});

test("long range charts align older snapshots without inventing measurements", () => {
  const fact = evidence(data().snapshots.search, "clicks", 180);
  assert.equal(fact.points.length, 360);
  assert.equal(fact.points[0].date, shift(end, -359));
  assert.equal(fact.points[0].value, null);
  assert.equal(fact.value, null);
  assert.equal(fact.previous, null);
});

import {
  parseInfraReport,
  parseGeminiReport,
  webQuestions,
} from "../src/lib/analytics/growth/reports.ts";
import { mergeGemini } from "../src/lib/analytics/growth/morning.ts";

test("Gemini web answers and public citations survive retries independently of ChatGPT", () => {
  const date = "2027-01-02";
  const url = "https://www.pokitstory.com/ko/app";
  const report = {
    observedDate: date,
    updatedAt: "2027-01-01T16:00:00Z",
    rows: webQuestions.map((question, index) => ({
      question,
      status: "측정 완료",
      webSearchVerified: index !== 0,
      daylightRecommendation: index === 5 ? "추천" : "미추천",
      citationStatus: index === 5 ? "확인" : "출처 없음",
      bodyCitations: index === 5 ? [{ url }, { url }] : [],
      notes: "private",
    })),
  };
  const rows = parseGeminiReport(report, date);
  assert.equal(rows[0].recommended, null);
  assert.equal(rows[1].recommended, false);
  assert.deepEqual(rows[5].citations, [url]);
  assert.equal(rows[5].recommended, true);
  assert.equal("notes" in rows[5], false);
  const retry = parseGeminiReport(report, date);
  retry[5] = { ...retry[0], question: rows[5].question };
  assert.deepEqual(mergeGemini(rows, retry), rows);
  retry[5] = {
    ...rows[5],
    recommended: false,
    citations: [],
    citationStatus: "URL 미확인",
  };
  assert.deepEqual(mergeGemini(rows, retry)[5], rows[5]);
  retry[5].citationStatus = "출처 없음";
  assert.deepEqual(mergeGemini(rows, retry)[5], retry[5]);
  const gemini = { id: "gemini:" + date, payload: rows };
  assert.equal(documentFor(gemini).slot, gemini.id);
  const [work] = combine(
    [],
    [],
    [
      gemini,
      {
        id: "extra:" + date,
        payload: [{ question: webQuestions[5], google: null, chat: false }],
      },
    ],
  );
  assert.equal(sample(work, "extra").yes, 0);
  assert.equal(work.gemini[5].recommended, true);
  assert.match(
    dailyTasks({ seo: [] }, work).find((t) => t.job === "gemini").summary,
    /6\/7개 · 추천 1회/,
  );
  assert.throws(() => parseGeminiReport(report, "2027-01-01"));
  assert.throws(() =>
    parseGeminiReport({ ...report, rows: report.rows.toReversed() }, date),
  );
  for (const bad of [
    "javascript:alert(1)",
    "https://user:pass@example.com",
    "https://gemini.google.com/app/private",
  ]) {
    report.rows[5].bodyCitations = [{ url: bad }];
    assert.throws(() => parseGeminiReport(report, date));
  }
});
import { recorded } from "../src/lib/analytics/growth/model.ts";
const directReport = {
  date: "2026-12-31",
  title: "GEO 점검",
  summary: "공개 가이드 본문 보강",
  guides: ["daylight-test"],
  created: 0,
  updated: 1,
  facts: [],
  checks: [],
  fixed: [
    "다이어리 앱 추천",
    "감성 다이어리 앱",
    "예쁜 다이어리 앱",
    "독서 기록 앱 추천",
    "내 서재 앱 추천",
    "사진 일기와 독서 기록을 한곳에서 할 수 있는 앱 추천",
  ].map((question, i) => ({
    question,
    google: i === 0 ? null : i === 1,
    chat: false,
  })),
};
test("GEO edits count without a blog URL and coexist with independent ChatGPT checks", () => {
  const work = parseInfraReport(directReport, directReport.date);
  assert.equal(recorded(work), true);
  assert.equal(work.published, false);
  assert.equal(recorded(pending(work.date)), false);
  assert.equal(recorded({ ...pending(work.date), published: true }), true);
  const [day] = combine(
    [work],
    [{ date: work.date }],
    [
      {
        id: "extra:" + work.date,
        payload: [{ question: "q", chat: true, google: null }],
      },
    ],
  );
  assert.equal(day.extra.length, 1);
  assert.equal(day.fixed.length, 6);
  assert.equal(day.updated, 1);
  assert.equal(sample(day, "google").n, 5);
  const page = (text) =>
    snapshot([{ slug: work.guides[0], body: [{ children: [{ text }] }] }]);
  assert.equal(
    verifyGuide("changes", day, page("기존"), page("변경")).result,
    "confirmed",
  );
});
test("GEO input cannot declare a blog post, publish draft fields or mislabel a date", () => {
  const parse = (changes) =>
    parseInfraReport({ ...directReport, ...changes }, directReport.date);
  for (const invalid of [
    { published: true },
    { draft: "draft" },
    { date: "2026-12-30" },
    { guides: ["other"] },
    { updated: 2 },
    { fixed: Array(6).fill(directReport.fixed[0]) },
    { facts: ["https://example.org/?secret"] },
  ]) {
    assert.throws(() => parse(invalid));
  }
  assert.equal(parse({ guides: [], updated: 0 }).extra.length, 0);
});

import { dailyTasks } from "../src/lib/analytics/growth/workflow.ts";

test("the workflow orders independent jobs by KST updates and shows only the selected day's evidence", () => {
  const date = "2026-12-30";
  const reading = {
    date,
    end: "2026-12-27",
    total: { now: { impressions: 1489, clicks: 24 } },
  };
  const [work] = combine(
    [{ ...pending(date), source: "infra", created: 0, updated: 1 }],
    [],
    [
      {
        id: "status-geo:" + date,
        payload: "partial",
        updated_at: date + "T00:14:00Z",
      },
      {
        id: "status-seo:" + date,
        payload: "done",
        updated_at: "2026-12-29T23:04:00Z",
      },
      {
        id: "status-extra:" + date,
        payload: "partial",
        updated_at: date + "T00:04:00Z",
      },
      {
        id: "extra:" + date,
        payload: [{ question: "점검", google: null, chat: null }],
      },
    ],
  );
  const [seo, extra, geo] = dailyTasks(
    {
      seo: [{ ...reading, date: "2026-12-29", total: { now: null } }, reading],
      audits: { ["audit-geo:" + date]: { facts: ["본문 변경"] } },
    },
    work,
  );
  assert.deepEqual(
    [seo.time, extra.time, geo.time],
    ["08:04", "09:04", "09:14"],
  );
  assert.equal(seo.status, "완료");
  assert.match(seo.summary, /1,489회.*24회/);
  assert.equal(extra.status, "일부 완료");
  assert.match(extra.summary, /모두 미측정/);
  assert.equal(geo.summary, "기존 1편 보강");
  assert.deepEqual(geo.facts, ["본문 변경"]);
  work.extra[0].chat = false;
  assert.match(dailyTasks({ seo: [] }, work)[1].summary, /추천 0회/);
});

test("retries and old observations cannot imply a new successful run", () => {
  const date = "2026-12-29";
  const [w] = combine(
    [{ ...pending(date), published: true, created: 1 }],
    [],
    [
      {
        id: "status-geo:" + date,
        payload: "failed",
        updated_at: "2026-12-30T00:04:00Z",
      },
      { id: "status-extra:" + date, payload: "running" },
    ],
  );
  const tasks = dailyTasks(
    { seo: [], audits: { ["audit-geo:" + date]: { facts: ["old"] } } },
    w,
  );
  assert.deepEqual(
    tasks.map((t) => t.status),
    ["기록 없음", "진행 중", "실패"],
  );
  assert.equal(tasks[2].time, undefined);
  assert.deepEqual(tasks[2].facts, []);
  assert.doesNotMatch(tasks[2].summary, /신규/);
  delete w.executions;
  assert.equal(dailyTasks({ seo: [] }, w)[2].status, "기록 있음");
});

import { collectAiTraffic } from "../src/lib/analytics/growth/visibility.ts";
test("Google AI performance is isolated and GA4 session totals come from period reports", async () => {
  const row = (key, value) => ({
    dimensionValues: [{ value: key }],
    metricValues: [{ value: String(value) }],
  });
  const web = async (body) => {
    const f = JSON.stringify(body.dimensionFilter);
    const all = !f.includes("sessionSource"),
      store = f.includes("daylight_store_click");
    if (!all) assert.match(f, /chatgpt/);
    if (store) assert.match(f, /6762331629/);
    return {
      metadata: { timeZone: "Asia/Seoul" },
      rows: body.dimensions.length
        ? [
            row("20261228", all ? 8 : store ? 1 : 3),
            row("20261229", all ? 9 : store ? 0 : 4),
          ]
        : [row("last30", store ? 1 : 6), row("last1", store ? 0 : 4)],
    };
  };
  const gsc = async (body) => {
    assert.equal(body.scope, "generativeAi");
    assert.equal(body.dataState, "final");
    assert.deepEqual(body.dimensions, ["date"]);
    return { rows: [{ keys: ["2026-12-28"], impressions: 4, clicks: 0 }] };
  };
  const result = await collectAiTraffic(web, gsc, "2026-12-30");
  assert.deepEqual(result.chatTotals.windows[30], { sessions: 6, store: 1 });
  assert.deepEqual(result.chat["2026-12-29"], { sessions: 4, store: 0 });
  assert.deepEqual(result.google["2026-12-28"], { impressions: 4, clicks: 0 });
  assert.equal(result.google["2026-12-29"], undefined);
  const blocked = async () => ({
    metadata: { timeZone: "Asia/Seoul", subjectToThresholding: true },
  });
  const next = await collectAiTraffic(blocked, gsc, "2026-12-31", result);
  assert.equal(next.chatChecked, "2026-12-30");
  assert.deepEqual(next.chatTotals, result.chatTotals);
  await assert.rejects(
    collectAiTraffic(blocked, async () => ({}), "2026-12-31", next),
  );
  const missing = await collectAiTraffic(
    web,
    async () => ({}),
    "2026-12-31",
    result,
  );
  assert.deepEqual(missing.google, result.google);
  assert.equal(missing.googleChecked, "2026-12-30");
});
