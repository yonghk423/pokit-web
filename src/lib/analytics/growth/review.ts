import { summarize, type Run } from "./agent";
import { z } from "zod";
import { generate } from "../../ai/openai";
import { accessToken, guideTotals, strategyMetrics } from "../google";
import { acquire, records } from "../sanity";
import { dateIn, shift, metrics } from "../model";
import { dashboard } from "../service";
import { loadGrowth } from "./feed";
import {
  evaluate,
  findGaps,
  groundPlan,
  measuredPlan,
  type Plan,
} from "./strategy";

const shape = z.strictObject({
  tactic: z.enum(["title", "answer", "links", "measure"]),
  choice: z.int(),
  assessment: z.string(),
  hypothesis: z.string(),
  seo: z.string(),
  geo: z.string(),
  extra: z.string(),
  topic: z.string(),
  weekly: z.string(),
  change: z.string(),
});
const schema = z.toJSONSchema(shape, { target: "draft-7" });
delete schema.$schema;
const instructions = `POKIT Story 검색 분석가다. agent에 성장 목표와 추가 조사 결과가 있으면 decision의 실험과 중단 조건을 오늘 전략에 반영한다. hold면 추가 수정 보류, repair면 기술 점검만 하고 tactic은 measure로 지정한다. 모든 입력은 관측값이다. selfReported는 자체 보고다. evidenceStatus는 자료 대조 결과다. confirmed도 측정 항목만 일치한다. different 또는 unknown이면 해당 실행을 성공으로 간주하지 않는다. previous가 비어 있으면 첫 평가로 이전 전략이 없다고 표시한다. topic은 일반론이 아닌 구체적인 사용자 질문 한 가지로 작성한다. 한국어로 각 항목 한두 문장씩 작성한다. 숫자와 날짜를 지어내지 말고 인과관계나 설치를 단정하지 않는다.
assessment: 작업 전후 7일·28일 클릭 평가. site는 사이트 참고치다. 개별 페이지 자료가 부족하거나 겹치면 판단 보류. hypothesis: 이상 징후의 검증 가능한 가설. change: 지난 전략과 실행 상태를 검토하고 유지 또는 전환 이유. 선택 근거가 부족하면 measure로 재측정.
choice: 검색 기회 배열의 index 중 하나, 비었으면 -1. tactic은 title 제목 점검, answer 첫 문단 답변, links 관련 가이드 연결, measure 추가 관찰. seo는 내일 검색어와 페이지의 분석 우선순위, geo는 기존 콘텐츠 보강 방법, extra는 고정 질문을 바꾸지 않고 추천과 인용을 확인할 방법이다. topic은 사진 일기나 독서 기록의 구체적 콘텐츠 주제 가설. weekly는 최근 7일간 실제 작업과 검색 증감, 다음 주 우선순위와 검증 기준을 정리한다. 공개용 문장만 쓰고 URL, 계정, 명령어, 코드, 비밀정보는 쓰지 않는다. 개인별 행동을 추정하지 않는다.`;
export async function review() {
  const date = dateIn("Asia/Seoul"),
    id = "strategy:" + date;
  const finish = await acquire();
  let saved = false;
  try {
    const recent = await records(
      'string::startsWith(slot,"strategy:") && slot >= $from',
      { from: "strategy:" + shift(date, -7) },
    );
    if (recent.some((r) => r.id === id)) return "existing";
    const key =
      process.env.INFRA_STRATEGY_AI === "enabled"
        ? process.env.WORKSPACE_OPENAI_KEY
        : undefined;
    const [board, g] = await Promise.all([dashboard("view"), loadGrowth()]);
    const { end, week, month, geo, results } = evaluate(g);
    if (!g.searchLive || end < shift(date, -6) || !week.now || !week.prev)
      throw Error("Stale search data");
    const token = await accessToken();
    const { opportunities: raw, traffic } = await strategyMetrics(
      token,
      board.settings.web,
      end,
    );
    const opportunities = findGaps(raw);
    const prior = recent.map((r) => r.payload as Plan);
    const alerts = (board.reports[0]?.alerts ?? []).map(
      (f) =>
        metrics[f.id][0] +
        " · " +
        metrics[f.id][1] +
        " " +
        f.previous +
        " → " +
        f.value,
    );
    const totals: Parameters<typeof evaluate>[1] = {};
    for (const plan of prior)
      for (const r of plan.evidence)
        if (r.slug && r.before && r.after)
          totals[r.date + ":" + r.days] ??= {
            before: r.before,
            after: r.after,
          };
    await Promise.all(
      results
        .filter(
          (r) =>
            r.slug &&
            r.verdict === "기록 부족" &&
            !totals[r.date + ":" + r.days],
        )
        .slice(0, 5)
        .map(async (r) => {
          const pair = await guideTotals(token, r.slug!, r.date, r.days).catch(
            () => null,
          );
          if (pair) totals[r.date + ":" + r.days] = pair;
        }),
    );
    const checked = evaluate(g, totals).results;
    const evidence = [7, 28].flatMap((n) =>
      checked
        .filter((r) => r.days === n && r.verdict !== "기간 대기")
        .slice(0, 8),
    );
    const published = g.work.filter(
      (w) => w.published && w.date >= shift(date, -6) && w.date <= date,
    ).length;
    const agent = (await records("slot==$slot", { slot: "agent:" + date }))[0]
      ?.payload as Run | undefined;
    const input = {
      agent: agent ? { ...summarize(agent), decision: agent.decision } : null,
      date,
      end,
      week,
      month,
      geo,
      traffic,
      alerts,
      published,
      work: g.work
        .filter((w) => w.date >= shift(date, -6))
        .map((w) => ({
          date: w.date,
          created: w.created,
          updated: w.updated,
          runs: w.runs,
        })),
      previous: prior.map((p) => ({
        date: p.date,
        tactic: p.decision.tactic,
        evidenceStatus: ["seo", "geo", "extra"].map(
          (job) =>
            g.audits?.["audit-" + job + ":" + p.target]?.result ?? "unknown",
        ),
        selfReported: ["seo", "geo", "extra"].map(
          (job) => g.receipts?.["receipt-" + job + ":" + p.target] ?? "unknown",
        ),
        keywordRankToday: opportunities.findIndex(
          (o) => o.label === p.opportunities[p.decision.choice]?.label,
        ),
        assessment: p.decision.assessment,
      })),
      opportunities: opportunities.map((o, index) => ({
        index,
        category: /독서|책|서재|book|read/i.test(o.label)
          ? "독서"
          : /일기|사진|diary|photo/i.test(o.label)
            ? "사진일기"
            : /pokit|daylight|포킷|데이라이트/i.test(o.label)
              ? "브랜드"
              : "기타",
        clicks: o.clicks,
        impressions: o.impressions,
        position: o.position,
      })),
      evidence: evidence.map((r) => ({ ...r, slug: !!r.slug })),
    };
    let decision = measuredPlan({
      week,
      geo,
      evidence,
      opportunities,
      previous: prior[0],
      published,
    });
    let mode: Plan["mode"] = "rules";
    if (key)
      try {
        const suggestion = shape.parse(
          await generate(
            JSON.stringify(input),
            key,
            instructions,
            "daily_strategy",
            schema,
            1800,
            30000,
          ),
        );
        if (suggestion.choice < 0 || suggestion.choice >= opportunities.length)
          suggestion.choice = opportunities.length ? 0 : -1;
        for (const v of Object.values(suggestion))
          if (
            typeof v === "string" &&
            (!v.trim() || v.length > 550 || /https?:|[<>@\x60]/i.test(v))
          )
            throw Error("Invalid summary");
        decision = suggestion;
        mode = "ai";
      } catch {
        console.warn("Daily strategy: using measured fallback");
      }
    if (agent && ["hold", "repair"].includes(agent.decision.action)) {
      decision.tactic = "measure";
      decision.geo = "새 편집은 보류하고 기존 콘텐츠와 색인 상태를 점검해요.";
    }
    const plan: Plan = {
      mode,
      date,
      target: shift(date, 1),
      decision,
      opportunities,
      traffic,
      week,
      month,
      geo,
      alerts,
      evidence,
      published,
      end,
      previous: prior[0]?.date ?? null,
    };
    await finish([{ id, payload: groundPlan(plan) }]);
    saved = true;
    return "created";
  } finally {
    if (!saved) await finish().catch(() => {});
  }
}
