// Run with node --env-file=.env.local --import tsx scripts/infra-morning.mjs seo|geo|extra|gemini done|running|partial|failed [KST date]
import {
  capture,
  unknown,
  verifyGuide,
  verifyExtra,
  verifySeo,
} from "../src/lib/analytics/growth/audit.ts";
import fs from "node:fs";
import { homedir } from "node:os";
import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import { shift, dateIn } from "../src/lib/analytics/model.ts";
import {
  answer,
  parseGeminiReport,
  parseInfraReport,
} from "../src/lib/analytics/growth/reports.ts";
import {
  jobs,
  mergeGemini,
  mergeProbes,
  states,
} from "../src/lib/analytics/growth/morning.ts";
import {
  documentFor,
  mutate,
  records,
  query,
} from "../src/lib/analytics/sanity.ts";
process.env.INFRA_SANITY_TOKEN ??= process.env.SANITY_API_WRITE_TOKEN;
const [job, status, ...args] = process.argv.slice(2);
const date = args.find((v) => !v.startsWith("--")) ?? dateIn("Asia/Seoul");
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
    delete raw.ideas;
    return [
      {
        id: "seo:" + date,
        payload: {
          date,
          end,
          total: pair.parse(raw.total),
          app: pair.parse(raw.app),
        },
      },
      { id: "source-seo:" + date, payload: raw },
    ];
  }
  if (job === "gemini") {
    const raw = read(
      root + "pokit-web-daylight-geo-daily-check/gemini-web-" + date + ".json",
    );
    return [{ id: "gemini:" + date, payload: parseGeminiReport(raw, date) }];
  }
  if (job === "extra") {
    const raw = read(
      root + "pokit-web-daylight-geo-daily-check/chatgpt-web-" + date + ".json",
    );
    if (raw.observedDate !== date || raw.rows.length !== 7)
      throw Error("Unexpected probe set");
    const payload = raw.rows.map((r) => ({
      question: z.string().trim().min(1).max(180).parse(r.question),
      google: null,
      chat: r.status === "측정 완료" ? answer(r.daylightRecommendation) : null,
    }));
    if (new Set(payload.map((p) => p.question.normalize("NFC"))).size !== 7)
      throw Error("Duplicate probe");
    return [{ id: "extra:" + date, payload }];
  }
  const raw = read(root + "pokitstory-geo/" + date + "/infra.json");
  const payload = parseInfraReport(raw, date);
  return [{ id: "geo:" + date, payload }];
}
const baseline = "baseline-geo:" + date;
const audit = "audit-" + job + ":" + date;
async function inspect(rows, current) {
  if (job === "gemini") {
    const probes = rows[0].payload;
    const measured = probes.filter((r) => r.recommended !== null);
    const yes = measured.filter((r) => r.recommended).length;
    const urls = measured.reduce((n, r) => n + r.citations.length, 0);
    const missing = measured.filter(
      (r) => r.citationStatus === "URL 미확인",
    ).length;
    return {
      result:
        measured.length === probes.length && !missing ? "confirmed" : "partial",
      rule: "Gemini 웹 검색과 질문별 인용 URL",
      facts: [
        `Gemini 웹 검색 확인 ${measured.length}/${probes.length} · Daylight 추천 ${yes}건`,
        `인용 URL ${urls}개 · URL 미확인 질문 ${missing}개`,
      ],
    };
  }
  if (job === "seo") {
    const raw = rows.find((r) => r.id === "source-seo:" + date).payload;
    const top = raw.queries
      .slice()
      .sort((a, b) => b.impressions - a.impressions)[0];
    return verifySeo(top?.key ?? null, raw, date);
  }
  if (job === "geo") {
    const before = (await records("slot==$slot", { slot: baseline }))[0]
      ?.payload;
    if (!before) return unknown("작업 전 공개 원문을 확보하지 못했어요.");
    return verifyGuide("changes", rows[0].payload, before, current);
  }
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
  const run = { id: "status-" + job + ":" + date, payload: state };
  const all = [...rows, run];
  let geminiRevision;
  // Keep the earliest snapshot for the day, including on a retry.
  if (
    state === "running" &&
    job === "geo" &&
    !(await records("slot==$slot", { slot: baseline })).length
  ) {
    const before = await capture().catch(() => null);
    if (before) all.push({ id: baseline, payload: before });
    else console.warn("GEO baseline unavailable");
  }
  if (state === "done" || state === "partial") {
    let current;
    if (job === "gemini") {
      const row = rows[0];
      const previous = await query("*[_id==$id][0]{_rev,json}", {
        id: documentFor(row)._id,
      });
      if (previous) {
        geminiRevision = previous._rev;
        row.payload = mergeGemini(JSON.parse(previous.json), row.payload);
      }
    } else if (job === "extra") {
      const { id, payload } = rows[0];
      const previous = (await records("slot==$slot", { slot: id }))[0]?.payload;
      if (previous) rows[0].payload = mergeProbes(previous, payload);
    } else if (job === "geo") {
      const { id, payload } = rows[0];
      const previous = (await records("slot==$slot", { slot: id }))[0]?.payload;
      if (previous?.published) throw Error("Archived report is read-only");
      if (previous?.fixed)
        payload.fixed = mergeProbes(previous.fixed, payload.fixed);
      if (payload.guides.length) {
        current = await capture();
        if (!payload.guides.every((slug) => Object.hasOwn(current, slug)))
          throw Error("Guide is not public");
      }
    }
    const result = await inspect(rows, current).catch(() =>
      unknown("검증 원본을 읽지 못했어요."),
    );
    if (job === "gemini" && result.result !== "confirmed") {
      state = "partial";
      run.payload = state;
    }
    if (state === "partial" && result.result === "confirmed")
      result.result = "partial";
    all.push({ id: audit, payload: result });
  }
  const changes = all.map((row) => {
    const doc = documentFor(row);
    if (row.id === baseline) return { createIfNotExists: doc };
    if (row.id !== "gemini:" + date) return { createOrReplace: doc };
    // A concurrent retry must re-read the day's observations before merging.
    if (!geminiRevision) return { create: doc };
    return {
      patch: {
        id: doc._id,
        ifRevisionID: geminiRevision,
        set: { json: doc.json, recordedAt: doc.recordedAt },
      },
    };
  });
  await mutate(changes);
  const stored = await records("slot in $keys", { keys: all.map((r) => r.id) });
  for (const r of all) {
    const v = stored.find((s) => s.id === r.id);
    if (!v || !isDeepStrictEqual(r.payload, v.payload))
      throw Error("Verification failed");
  }
  console.log(date, job, state, "Sanity verified", stored.length);
}
if (args.includes("--preview")) {
  if (status === "done" || status === "partial") {
    try {
      await source();
    } catch {
      console.error(date, job, "입력 파일의 날짜와 공개용 필드를 확인하세요.");
      process.exit(1);
    }
  }
  console.log(date, job, "저장 전 미리보기");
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
