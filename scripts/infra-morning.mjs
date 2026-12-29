// Run with node --env-file=.env.local --import tsx scripts/infra-morning.mjs seo|geo|extra done|running|partial|failed [KST date]
import {
  capture,
  unknown,
  verifyGuide,
  verifySeo,
  verifyExtra,
} from "../src/lib/analytics/growth/audit.ts";
import fs from "node:fs";
import { homedir } from "node:os";
import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import { nextPlan, tactics } from "../src/lib/analytics/growth/strategy.ts";
import { shift, dateIn } from "../src/lib/analytics/model.ts";
import {
  answer,
  mergeReports,
  parseReport,
  published,
} from "../src/lib/analytics/growth/reports.ts";
import { jobs, states, pending } from "../src/lib/analytics/growth/morning.ts";
import { documentFor, mutate, records } from "../src/lib/analytics/sanity.ts";
process.env.INFRA_SANITY_TOKEN ??= process.env.SANITY_API_WRITE_TOKEN;
const [job, status, ...args] = process.argv.slice(2);
const date = args.find((v) => !v.startsWith("--")) ?? dateIn("Asia/Seoul");
const receipt = "receipt-" + job + ":" + date;
async function strategy() {
  const slot = "strategy:" + shift(date, -1);
  const day = shift(date, -1);
  const rows = await records("slot in $keys", {
    keys: [slot, receipt, "agent:" + day, "vote:" + day],
  });
  const agent = rows.find((r) => r.id === "agent:" + day)?.payload;
  const vote = rows.find((r) => r.id === "vote:" + day)?.payload;
  const plan = nextPlan(
    rows.filter((r) => r.id === slot).map((r) => r.payload),
    date,
  );
  if (!plan) return;
  const d = plan.decision;
  return {
    target: date,
    tactic: tactics[d.tactic],
    criterion: d.tactic,
    keyword: plan.opportunities[d.choice]?.label ?? null,
    focus: d[job],
    growth:
      agent?.target === date
        ? {
            priority: agent.decision.priority,
            action: agent.decision.action,
            experiment: agent.decision.experiment,
            stop: agent.decision.stop,
            approval: vote ?? "pending",
            approvedReview: vote === "approve" ? agent.decision.request : null,
            inspection: agent.checks
              .filter((c) => c.status === "FAIL" || c.status === "PARTIAL")
              .map((c) => c.path),
          }
        : null,
    topic: d.topic,
    weekly: d.weekly,
    receipt: rows.find((r) => r.id === receipt)?.payload,
  };
}
if (
  !Object.hasOwn(jobs, job) ||
  !Object.hasOwn(states, status) ||
  !/^20\d\d-\d\d-\d\d$/.test(date) ||
  new Date(date).toISOString().slice(0, 10) !== date
)
  throw Error("Invalid run");
const home = homedir(),
  root = home + "/.codex/automations/";
const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const count = z
  .object({
    impressions: z.number().nonnegative(),
    clicks: z.number().nonnegative(),
    position: z
      .number()
      .nullish()
      .transform((n) => n ?? null),
  })
  .nullable();
const pair = z.object({ now: count, prev: count });
async function source() {
  if (job === "seo") {
    const raw = read(
      home +
        "/Library/Application Support/App Marketing/seo-v1/" +
        date +
        ".json",
    );
    const end = z.iso.date().parse(raw.ranges[0].end);
    const ideas = [
      ...new Set(
        z
          .array(z.object({ action: z.string().max(320) }))
          .parse(raw.ideas)
          .map((v) => v.action),
      ),
    ];
    return [
      {
        id: "seo:" + date,
        payload: {
          date,
          end,
          total: pair.parse(raw.total),
          app: pair.parse(raw.app),
          ideas,
        },
      },
      { id: "source-seo:" + date, payload: raw },
    ];
  }
  if (job === "extra") {
    const raw = read(
      root + "pokit-web-daylight-geo-daily-check/chatgpt-web-" + date + ".json",
    );
    if (raw.observedDate !== date || raw.rows.length !== 7)
      throw Error("Unexpected probe set");
    const payload = raw.rows.map((r) => ({
      question: z.string().min(1).max(180).parse(r.question),
      google: null,
      chat: r.status === "측정 완료" ? answer(r.daylightRecommendation) : null,
    }));
    return [{ id: "extra:" + date, payload }];
  }
  const post = mergeReports([], await published().catch(() => [])).find(
    (w) => w.date === date,
  );
  if (post) return [{ id: "geo:" + date, payload: post }];
  // Unpublished work contributes only measured values. Never send draft text.
  const raw = read(root + "pokitstory-geo/" + date + "/report-content.json");
  const { fixed, extra } = parseReport({
    slug: "pokitstory-geo-daily-report-" + date,
    body: raw.body
      .filter((b) => b.rows)
      .map((b) => ({ headers: b.headers, rows: b.rows.map((r) => r.cells) })),
  });
  if (!fixed.length && !extra.length) throw Error("No observations");
  return [{ id: "geo:" + date, payload: { ...pending(date), fixed, extra } }];
}
const baseline = "baseline-geo:" + date;
const audit = "audit-" + job + ":" + date;
async function inspect(plan, rows, state) {
  if (!plan?.receipt || state === "failed")
    return unknown("시작 기록이 없거나 작업이 실패했어요.");
  if (job === "geo") {
    const before = (await records("slot==$slot", { slot: baseline }))[0]
      ?.payload;
    if (!before) return unknown("작업 전 공개 원문을 확보하지 못했어요.");
    return verifyGuide(
      plan.criterion,
      rows[0].payload,
      before,
      await capture(),
    );
  }
  if (job === "seo")
    return verifySeo(
      plan.keyword,
      rows.find((r) => r.id === "source-seo:" + date).payload,
      date,
    );
  const previous = shift(date, -1);
  const refs = await records("slot in $slots", {
    slots: ["extra:" + previous, "geo:" + previous],
  });
  const questions =
    refs.find((r) => r.id === "extra:" + previous)?.payload ??
    refs.find((r) => r.id === "geo:" + previous)?.payload?.extra ??
    [];
  return verifyExtra(
    read(
      root + "pokit-web-daylight-geo-daily-check/chatgpt-web-" + date + ".json",
    ),
    date,
    questions.map((p) => p.question),
  );
}
async function save(state, rows = []) {
  const all = [...rows, { id: "status-" + job + ":" + date, payload: state }];
  if (state === "running") {
    const plan = await strategy();
    if (plan) {
      if (job === "geo" && !plan.receipt) {
        const before = await capture().catch(() => null);
        if (before) all.push({ id: baseline, payload: before });
        else console.warn("GEO baseline unavailable");
      }
      console.log("STRATEGY_DATA", JSON.stringify(plan));
      if (!plan.receipt) all.push({ id: receipt, payload: "read" });
    } else console.log("NO_PLAN");
  } else {
    const plan = await strategy();
    if (plan) {
      const result = await inspect(plan, rows, state).catch(() =>
        unknown("검증 원본을 읽지 못했어요."),
      );
      if (state === "partial" && result.result === "confirmed")
        result.result = "partial";
      all.push({ id: audit, payload: result });
      console.log("VERIFICATION", result.result, result.rule);
    }
    if (
      plan?.receipt &&
      (args.includes("--applied") || args.includes("--skipped"))
    )
      all.push({
        id: receipt,
        payload:
          state !== "failed" && args.includes("--applied")
            ? "applied"
            : "skipped",
      });
  }
  const changes = all.map((row) =>
    row.id === baseline
      ? { createIfNotExists: documentFor(row) }
      : { createOrReplace: documentFor(row) },
  );
  if (job === "geo" && rows.length && !rows[0].payload.published)
    changes[0] = { createIfNotExists: documentFor(rows[0]) };
  await mutate(changes);
  const stored = await records("slot in $keys", { keys: all.map((r) => r.id) });
  for (const r of all) {
    const v = stored.find((s) => s.id === r.id);
    if (
      !v ||
      (!isDeepStrictEqual(r.payload, v.payload) &&
        !(
          r.id.startsWith("geo:") &&
          v.payload.published &&
          !r.payload.published
        ))
    )
      throw Error("Verification failed");
  }
  console.log(date, job, state, "Sanity verified", stored.length);
}
if (args.includes("--preview")) {
  console.log(JSON.stringify((await strategy()) ?? null));
  process.exit(0);
}
try {
  let rows = [];
  if (status === "done" || status === "partial") {
    try {
      rows = await source();
    } catch {
      await save("failed");
      throw Error("Invalid input");
    }
  }
  await save(status, rows);
} catch {
  console.error(
    date,
    job,
    "Sync failed. Check the dated source and Sanity connection.",
  );
  process.exitCode = 1;
}
