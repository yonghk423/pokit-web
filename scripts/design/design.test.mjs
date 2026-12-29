import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { planReuse } from "../../src/design-system/reuse.ts";
import { references } from "../../src/design-system/references.ts";
import {
  parseReviews,
  designNotification,
} from "../../src/lib/ai/design-reviews.ts";
import { audit, auditFile, metrics } from "./audit.mjs";
import { compare, markdown } from "./report.mjs";

const file = "src/components/example.tsx";
const css = "src/app/globals.css";
const sample = (jsx = "", theme = "") => ({
  version: 1,
  hashes: {},
  ...audit([
    [file, jsx],
    [css, theme],
  ]),
});
const sha = "d".repeat(40);

test("every recommendation resolves to real source and distinguishes navigation from actions", () => {
  for (const name of [...Object.keys(references), "PillLink"]) {
    const pick = planReuse(name).candidates[0];
    assert.equal(pick.name, name);
    assert.match(
      readFileSync(pick.source, "utf8"),
      new RegExp("export (?:async )?function " + name + "\\b"),
    );
    assert.match(pick.story, /--docs$/);
  }
  assert.deepEqual(
    planReuse("상세로 이동하는 버튼").candidates.map((c) => c.name),
    ["PillLink"],
  );
  assert.equal(planReuse("저장 버튼").candidates[0].name, "PillButton");
  assert.equal(
    planReuse("글 카드에 북마크 저장 버튼 추가").decision,
    "조합·확장 검토",
  );
  assert.match(planReuse("서재 책 검색").notes.join(" "), /제출 경로/);
  assert.equal(planReuse("주식 차트").decision, "추가 탐색");
});

test("aliases count JSX use and ignore type imports, arbitrary strings and same-name modules", () => {
  const data =
    sample(`import { PillButton as Save, type PillLink } from "./pill-button";
  import { ArticleCard } from "./other";
  const other = "#facade";
  export const Child = () => <><Save>save</Save><ArticleCard/><a href="#abc">link</a></>`);
  assert.deepEqual(metrics(data).counts, { PillButton: 1 });
  assert.deepEqual(data.issues, []);
});

test("tokens and URLs are valid, literal colors in classes, style, SVG and CSS are reported", () => {
  const data = sample(
    `const cls=cn("hover:bg-[#abc]", show && "text-ink");
    const view=<div className={cls} style={{color:"rgb(15 30 255)"}}><svg fill="#12345678"/></div>`,
    `@theme static { --color-brand: #abcdef; } /* #abc */
     .link{ background:url(#abc);color:var(--color-brand); border:1px solid #caa; }`,
  );
  assert.deepEqual(data.issues.map((i) => i.value).sort(), [
    "#12345678",
    "#abc",
    "#caa",
    "rgb(15 30 255)",
  ]);
});

test("native controls with distinct behavior are allowed, potential clones are suggestions", () => {
  const data =
    sample(`const controls=<><button type="button" aria-pressed={true}>tab</button>
    <button className="button-pill">저장</button><a href="/" className="button-pill">홈</a>
    <input type="search" name="q" /></>`);
  const report = compare(sample(), data);
  assert.equal(report.errors, 0);
  assert.deepEqual(
    report.issues.map((i) => i.value),
    ["PillButton", "PillLink", "ArticlesArchiveSearch"],
  );
  assert.equal(report.warnings, 3);
});

test("empty controls, invalid semantics and nested actions fail", () => {
  const { issues } = auditFile(
    file,
    `import {PillButton as DoIt} from "./pill-button";
  const controls=<><button/><a href="/"><DoIt href="/">save</DoIt></a><PillLink>Missing</PillLink></>`,
  );
  assert.deepEqual(
    issues.map((i) => i.rule),
    ["empty", "nested", "semantics", "semantics"],
  );
});

test("a pre-existing issue moving by a line is ignored, a repeated occurrence is new", () => {
  const first = 'const a=<div className="bg-[#fff]"/>';
  assert.equal(compare(sample(first), sample("\n" + first)).errors, 0);
  const delta = compare(
    sample(first),
    sample(first + '\nconst b=<div className="bg-[#fff]"/>'),
  );
  assert.equal(delta.errors, 1);
  assert.equal(delta.issues[0].line, 2);
  assert.equal(compare(sample(first), sample()).resolved, 1);
});

test("simultaneous token changes use the final pair and show indirect impact", () => {
  const theme = (ink, bg) =>
    `@theme static {--color-ink: ${ink};--color-button-surface: ${bg};}`;
  const report = compare(
    sample("", theme("#000000", "#FFFFFF")),
    sample("", theme("#334455", "#334455")),
  );
  assert.equal(report.errors, 1);
  assert.equal(report.issues[0].rule, "contrast");
  assert.ok(report.affected.includes("WellnessNewsDigest"));
  const body = markdown(report, sha);
  assert.match(body, /21\.00 → 1\.00/);
  assert.doesNotMatch(body, /ai-infra\/design-system/);
  assert.match(body, /adoption\.json/);
  assert.match(body, /127\.0\.0\.1:6006\/index\.html/);
});

const pr = {
  number: 7,
  head: { sha },
  created_at: "2026-12-01T00:00:00Z",
  merged_at: "2026-12-01T00:05:00Z",
};
const bot = {
  id: 5,
  user: { login: "github-actions[bot]", type: "Bot" },
  issue_url: "https://api.github.com/repos/yonghk423/pokit-web/issues/7",
  created_at: "2026-12-01T00:00:35Z",
  body:
    markdown(compare(sample(), sample()), sha) +
    "untrusted comment text @channel",
};
test("only the current bot report is counted. Slack carries numbers and a fixed repository URL", () => {
  for (const c of [
    { ...bot, user: { login: "example", type: "User" } },
    { ...bot, issue_url: bot.issue_url + "0" },
    { ...bot, body: bot.body.replace(sha, "c".repeat(40)) },
  ]) {
    assert.deepEqual(parseReviews([pr], [c]), []);
  }
  const [record] = parseReviews([pr], [bot]);
  assert.equal(record.firstReviewSeconds, 35);
  assert.equal(record.mergeSeconds, 300);
  const notification = designNotification(record, true);
  assert.equal(notification.id, designNotification(record, false).id);
  assert.doesNotMatch(notification.comment, /untrusted|@channel/);
  assert.match(notification.comment, /^\[전송 테스트\]/);
});

test("approval requires an admin, matches HEAD and queues once per commit. n8n alone dispatches", async (t) => {
  Object.assign(process.env, {
    WORKSPACE_SUPABASE_URL: "https://db.invalid",
    WORKSPACE_SUPABASE_SERVICE_KEY: "test-only",
    WORKSPACE_SLACK_WEBHOOK: "https://hooks.slack.com/services/testing",
    WORKSPACE_ADMIN_TOKEN: "fake-admin-token-123456789",
    WORKSPACE_RETRY_TOKEN: "fake-retry-token-123456789",
  });
  const require = createRequire(import.meta.url);
  const { POST } = require("../../src/app/api/ai/route.ts");
  const notify = require("../../src/app/api/ai/notify/route.ts").POST;
  const db = new Map(),
    sent = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    if (url.includes("/issues/comments?")) return Response.json([bot]);
    if (url.includes("/pulls?")) return Response.json([pr]);
    if (url.includes("?on_conflict=id")) {
      const row = JSON.parse(init.body);
      assert.match(init.headers.Prefer, /ignore-duplicates/);
      if (!db.has(row.id)) db.set(row.id, row);
      return new Response(null, { status: 201 });
    }
    if (url.includes("rpc/pokit_claim_notification_v3"))
      return Response.json(
        [...db.values()].map((row) => ({ ...row, suggestion: row.comment })),
      );
    if (url.startsWith("https://hooks.slack.com/")) {
      sent.push(JSON.parse(init.body));
      return new Response("ok");
    }
    if (init.method === "PATCH") {
      assert.equal(JSON.parse(init.body).slack_due_at, null);
      return new Response(null, { status: 204 });
    }
    throw Error("Unexpected request");
  });
  const request = (body, authorized = true) =>
    POST(
      new Request("https://example.com/api/ai", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: authorized
            ? "Bearer " + process.env.WORKSPACE_ADMIN_TOKEN
            : "",
        },
        body: JSON.stringify(body),
      }),
    );
  const input = {
    action: "design-share",
    number: 7,
    sha,
    approved: true,
    test: true,
  };
  assert.equal((await request(input, false)).status, 401);
  assert.equal((await request({ ...input, approved: false })).status, 400);
  assert.equal(
    (await request({ ...input, comment: "forward me" })).status,
    400,
  );
  assert.equal((await request({ ...input, sha: "a".repeat(40) })).status, 409);
  assert.equal(
    (
      await request({
        action: "suggest",
        target: "design-pr-7",
        comment: "invalid",
        role: "선택 안 함",
        shareWithSlack: true,
      })
    ).status,
    400,
  );
  assert.equal(db.size, 0);
  for (let i = 0; i < 2; i++) assert.equal((await request(input)).status, 200);
  assert.equal(db.size, 1);
  assert.equal(sent.length, 0);
  const poll = (key) =>
    notify(
      new Request("https://example.com/api/ai/notify", {
        method: "POST",
        headers: { authorization: "Bearer " + key },
      }),
    );
  assert.equal((await poll(process.env.WORKSPACE_ADMIN_TOKEN)).status, 401);
  assert.equal(
    (await (await poll(process.env.WORKSPACE_RETRY_TOKEN)).json()).delivered,
    true,
  );
  assert.equal(sent.length, 1);
  assert.match(sent[0].text, /PR #7/);
  assert.doesNotMatch(sent[0].text, /untrusted|@channel/);
});

test("removed contrast tokens block the review and exact color aliases are suggested", () => {
  const theme =
    "@theme static { --color-ink: #181a2e; --color-button-surface: #abcdef; }";
  const result = compare(
    sample("", theme),
    sample(
      'const x=<b style={{color:"#181A2E"}}/>',
      theme.replace("--color-button-surface: #abcdef;", ""),
    ),
  );
  assert.equal(result.errors, 2);
  assert.equal(
    result.issues.find((i) => i.rule === "color").suggestion,
    "var(--color-ink)",
  );
  assert.ok(result.issues.some((i) => i.rule === "missing"));
});
