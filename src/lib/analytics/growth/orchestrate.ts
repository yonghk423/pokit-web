import { activityKeys, dailyActivity } from "./activity";
import { z } from "zod";
import { generate, infraModel } from "../../ai/openai";
import { accessToken, investigate, strategyMetrics } from "../google";
import { acquire, documentFor, mutate, records } from "../sanity";
import { dateIn, shift } from "../model";
import { dashboard } from "../service";
import { loadGrowth } from "./feed";
import { maps, inspect } from "./inspection";
import {
  outcomes,
  shouldPause,
  defaults,
  labels,
  pathsFor,
  progress,
  summarize,
  type Tool,
  type Run,
  type AgentState,
  type Trace,
  type Decision,
} from "./agent";

export async function state(): Promise<AgentState> {
  const today = dateIn("Asia/Seoul");
  const rows = await records(
    'slot in $activity || slot=="growthTargets" || (string::startsWith(slot,"agent:") && slot >= $from) || string::startsWith(slot,"vote:")',
    { activity: activityKeys(today), from: "agent:" + shift(today, -30) },
  );
  const targets = rows.find((r) => r.id === "growthTargets")?.payload;
  return {
    today: dailyActivity(rows, today),
    configured: !!targets,
    targets: targets ?? defaults,
    runs: rows.filter((r) => r.id.startsWith("agent:")).map((r) => r.payload),
    votes: Object.fromEntries(
      rows
        .filter((r) => r.id.startsWith("vote:"))
        .map((r) => [r.id.slice(5), r.payload]),
    ),
  };
}
const intent = z.strictObject({
  tools: z.array(
    z.enum([
      "searchPages",
      "searchCountry",
      "webDevice",
      "webCountry",
      "appVersion",
      "appDevice",
      "inspectGuide",
      "inspectApp",
    ]),
  ),
});
export function parseTools(args: string) {
  const selected = [...new Set(intent.parse(JSON.parse(args)).tools)].slice(
    0,
    3,
  );
  if (!selected.length) throw Error("Missing tools");
  return selected;
}
async function choose(key: string, signals: object): Promise<Tool[]> {
  const parameters = z.toJSONSchema(intent, { target: "draft-7" });
  delete parameters.$schema;
  const res = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: infraModel,
      reasoning: { effort: "low" },
      store: false,
      input: JSON.stringify(signals),
      instructions:
        "성장 목표와 미달 지표, 최근 실험, 확인된 오류를 검토하고 필요한 서로 다른 추가 조사 도구 1~3개를 선택한다. 빈 데이터는 실패를 의미하지 않는다.",
      tools: [
        {
          type: "function",
          name: "investigate",
          description:
            "Google 읽기 전용. searchPages 검색 페이지, searchCountry 검색 국가, webDevice 웹 기기, webCountry 웹 국가, appVersion 앱 버전, appDevice 앱 기기, inspectGuide 추가 가이드 색인, inspectApp 추가 다국어 색인",
          strict: true,
          parameters,
        },
      ],
      tool_choice: "required",
      parallel_tool_calls: false,
      max_output_tokens: 1600,
    }),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(13000),
  });
  if (!res.ok) throw Error("Tool selection unavailable");
  const out = await res.json();
  const call = out.output?.find(
    (c: { type: string; name: string }) =>
      c.type === "function_call" && c.name === "investigate",
  );
  return parseTools(call.arguments);
}
const shape = z.strictObject({
  priority: z.enum(["active", "newUsers", "clicks", "store", "geo"]),
  action: z.enum(["investigate", "refresh", "discover", "repair", "hold"]),
  summary: z.string(),
  reason: z.string(),
  experiment: z.string(),
  stop: z.string(),
  proposal: z.enum(["none", "cta", "product", "technical"]),
  request: z.string(),
  memory: z.string(),
});
const schema = z.toJSONSchema(shape, { target: "draft-7" });
delete schema.$schema;
const instructions = `POKIT 성장 운영자. 한국어로 공개용 문장만 작성한다. 현재 목표는 28일간 앱 활성 사용자·신규 사용자·검색 클릭의 직전 28일 대비 증가율과 스토어 이동률·AI 추천 비율이다. 추가 조사 그룹은 익명 순번이다. 실제 국가, URL, 검색어, 사용자, 버전을 추측하지 않는다. summary는 핵심 문제와 기회, reason은 실제 근거와 불확실성, experiment는 비교 대상과 바꿀 변수 한 가지, stop은 기간과 중단 조건, memory는 지난 선택에서 배울 점을 각각 두 문장 이내로 작성한다. 자료가 없으면 미측정이며 인과나 설치를 단정하지 않는다. action은 investigate 유입 조사, refresh 기존 가이드, discover 주제 발굴, repair 색인 점검, hold 추가 수정 보류 중 선택한다. 이전 실험이 반복 하락했다면 hold. proposal은 사람의 판단이 필요한 경우만 cta 버튼 배치, product 앱 기능, technical 색인 설정을 선택하고 request에 승인받을 검토 범위를 명시한다. 없으면 none과 빈 문자열. 코드·주소·식별자·명령은 쓰지 않는다.`;
export async function runAgent() {
  const date = dateIn("Asia/Seoul"),
    slot = "agent:" + date;
  const finish = await acquire();
  let committed = false;
  try {
    const history = await state();
    if (history.runs.some((r) => r.date === date)) return "existing";
    const [token, board, g] = await Promise.all([
      accessToken(),
      dashboard("view"),
      loadGrowth(),
    ]);
    const end = Object.keys(g.site).sort().at(-1)!;
    const slugs = [
      ...new Set(
        g.work
          .slice()
          .reverse()
          .flatMap((w) => w.guides),
      ),
    ];
    const paths = pathsFor(date, slugs);
    const [sitemaps, initial, traffic] = await Promise.all([
      maps(token).catch(() => null),
      Promise.all(paths.map((path) => inspect(token, path).catch(() => null))),
      strategyMetrics(token, board.settings.web, end)
        .then((r) => r.traffic)
        .catch(() => ({ visits: null, store: null, event: null })),
    ]);
    const metrics = progress(g, board, traffic, history.targets);
    const checks = initial.filter((c) => c !== null);
    const prior = history.runs[0];
    const historySignals = history.runs.slice(0, 14).map((r) => ({
      ...summarize(r),
      memory: r.decision.memory,
      stop: r.decision.stop,
      vote: history.votes[r.date] ?? null,
      verification: ["seo", "geo", "extra"].map(
        (k) => g.audits?.["audit-" + k + ":" + r.target]?.result ?? null,
      ),
    }));
    const experiments = outcomes(g, history.runs);
    const signals = {
      metrics,
      searchFresh: g.searchLive,
      history: historySignals,
      inspections: initial.map((c) => c?.status ?? "UNKNOWN"),
      sitemaps: sitemaps?.map((r) => [r.errors, r.warnings, r.pending]),
      experiments,
    };
    let key =
      process.env.INFRA_STRATEGY_AI === "enabled"
        ? process.env.WORKSPACE_OPENAI_KEY
        : undefined;
    // Reserve both calls before dispatch. Retries cannot spend the budget again.
    if (key)
      try {
        await mutate([
          {
            create: documentFor({
              id: "agentBudget:" + date,
              payload: { limit: 2 },
            }),
          },
        ]);
      } catch {
        key = undefined;
      }
    let selected = false;
    let tools: Tool[] = ["searchPages", "webDevice"];
    if (key)
      try {
        tools = await choose(key, signals);
        selected = true;
      } catch {
        console.warn("Agent tool selection unavailable");
      }
    const traces: Trace[] = await Promise.all(
      tools.map(async (tool) => {
        try {
          if (tool === "inspectApp" || tool === "inspectGuide") {
            const path =
              tool === "inspectApp"
                ? ["/en/app", "/ja/app", "/zh-TW/app"].find(
                    (p) => !paths.includes(p),
                  )
                : slugs
                    .slice(2)
                    .map((s) => "/ko/articles/" + s)
                    .find((p) => !paths.includes(p));
            if (!path) throw Error("Missing candidate");
            const c = await inspect(token, path);
            checks.push(c);
            return { tool, ok: true, rows: [] };
          }
          const rows = await investigate(token, board, tool);
          return { tool, ok: true, rows };
        } catch {
          return { tool, ok: false, rows: [] };
        }
      }),
    );
    const issues =
      checks.filter((c) => c.status === "FAIL" || c.status === "PARTIAL")
        .length + (sitemaps?.filter((m) => m.errors || m.warnings).length ?? 0);
    const focus =
      metrics
        .filter((m) => m.rate != null)
        .sort((a, b) => a.attainment! - b.attainment!)[0]?.id ?? "clicks";
    let decision: Decision = {
      priority: focus,
      action: issues ? "repair" : "investigate",
      summary: labels[focus] + " 추이를 먼저 확인해요.",
      reason: "확인된 지표와 점검 결과를 기준으로 분류했어요.",
      experiment: "같은 페이지의 검색 클릭을 전후 7일간 비교해요.",
      stop: "실측 자료가 부족하면 변경을 보류해요.",
      proposal: "none",
      request: "",
      memory: "추가 조사 근거를 다음 평가에서 대조해요.",
    };
    const run: Run = {
      outcomes: experiments,
      model: infraModel,
      date,
      time: new Date().toISOString(),
      end,
      target: shift(date, 1),
      metrics,
      sitemaps,
      checks,
      traces,
      selected,
      decision,
      ai: false,
      prior: prior?.date ?? null,
      visits: traffic.visits,
      store: traffic.store,
      guide: slugs[0] ?? null,
      issues,
    };
    if (key)
      try {
        const result = shape.parse(
          await generate(
            JSON.stringify({ ...signals, results: summarize(run) }),
            key,
            instructions,
            "growth_decision",
            schema,
            1400,
            22000,
          ),
        );
        for (const [k, v] of Object.entries(result))
          if (
            (!v.trim() && !(k === "request" && result.proposal === "none")) ||
            v.length > 450 ||
            /https?:|[<>@\x60]/i.test(v)
          )
            throw Error("Bad decision");
        decision = result;
        run.ai = true;
      } catch {
        console.warn("Agent decision unavailable");
      }
    if (shouldPause(experiments, decision.action)) {
      decision = {
        ...decision,
        action: "hold",
        reason:
          "실행과 변경이 확인된 최근 두 비교에서 클릭이 줄어 같은 유형의 수정을 보류해요.",
        experiment: "최근 두 작업의 유입 페이지와 검색어를 다시 비교해요.",
        stop: "하락 원인을 검토하기 전까지 새 실험을 시작하지 않아요.",
      };
    }
    run.decision = decision;
    await finish([{ id: slot, payload: run }]);
    committed = true;
    return run.ai ? "ai" : "rules";
  } finally {
    if (!committed) await finish().catch(() => {});
  }
}
