import { spikes } from "./explore";
import { z } from "zod";
import { generate } from "@/lib/ai/openai";
import { drilldown } from "./google";
import {
  dateIn,
  metrics,
  sources,
  evidence,
  stale,
  type Board,
  type Evidence,
  type Report,
  type Note,
} from "./model";

const output = z.strictObject({
  notes: z.array(
    z.strictObject({
      id: z.string(),
      highlight: z.string(),
      hypothesis: z.string(),
      action: z.string(),
      dimension: z.enum([
        "country",
        "deviceCategory",
        "appVersion",
        "page",
        "query",
        "none",
      ]),
    }),
  ),
});
const schema = z.toJSONSchema(output, { target: "draft-7" });
delete schema.$schema;

const instructions = `POKIT 운영자에게 한국어로 최근 일주일과 직전 일주일의 변화를 해석한다.
입력으로 제공된 id 중 중요도와 영향이 높은 순으로 최대 세 건을 고른다. 서로 겹치는 해석은 묶는다.
수치는 화면에서 따로 표시한다. 숫자, 날짜, URL, 확인되지 않은 사실은 쓰지 않는다.
hypothesis에는 검증 가능한 원인 가설을 추정형 한 문장으로, action에는 구체적인 확인 방법을 한 문장으로 쓴다. 각 문장은 90자 이내다.
highlight에는 spikes에 있는 급증 날짜 중 주목할 날짜 하나 또는 빈 문자열을 쓴다.
추가 조회할 분류 dimension을 고른다. 앱은 country, appVersion, deviceCategory 중 하나, 웹은 country, deviceCategory 중 하나, 검색 clicks는 page, query, country 중 하나, japan은 page, query 중 하나, 나머지는 none이다. 앱 설치나 매출을 추정하지 않는다.`;

export function candidates(board: Board, now: Date) {
  return board.settings.widgets
    .flatMap((w) => {
      const snapshot = board.snapshots[metrics[w.id][0]];
      if (
        !snapshot ||
        snapshot.error ||
        snapshot.warning ||
        stale(snapshot, now)
      )
        return [];
      const fact = evidence(snapshot, w.id, 7);
      if (
        !fact ||
        fact.value === null ||
        fact.previous === null ||
        fact.points.some((p) => p.value === null)
      )
        return [];
      const triggered =
        fact.change !== null &&
        fact.previous >= w.minimum &&
        Math.abs(fact.change) >= w.threshold;
      return [{ fact, setting: w, triggered }];
    })
    .sort(
      (a, b) =>
        b.setting.priority - a.setting.priority ||
        Math.abs(b.fact.change ?? 0) - Math.abs(a.fact.change ?? 0),
    );
}
function fallback(fact: Evidence): Note {
  const source = metrics[fact.id][0];
  return {
    fact,
    action:
      source === "search"
        ? "유입 페이지와 검색어를 확인하고 노출과 클릭률을 비교해 보세요."
        : source === "app"
          ? "앱 버전별 이용량과 최근 업데이트 날짜를 확인해 보세요."
          : "상위 페이지와 유입 경로별 변화를 확인해 보세요.",
  };
}
export async function brief(
  board: Board,
  token: Promise<string> | undefined,
  now = new Date(),
): Promise<Report> {
  const rows = candidates(board, now);
  const report: Report = {
    day: dateIn("Asia/Seoul", now),
    time: now.toISOString(),
    notes: [],
    alerts: rows
      .filter((x) => x.triggered && x.setting.alert)
      .map((x) => x.fact),
    message: "",
    ai: false,
  };
  const selected = rows.filter((x) => x.setting.ai);
  const changes = selected.filter((x) => x.triggered);
  if (!changes.length) {
    report.message = selected.length
      ? "비교 가능한 지표 중 설정한 기준을 넘은 변화가 없어요."
      : board.settings.widgets.some((w) => w.ai)
        ? "분석할 수 있는 두 주의 연속 자료가 아직 없어요."
        : "분석할 지표를 설정에서 선택해 주세요.";
    return report;
  }
  report.notes = changes.slice(0, 3).map((c) => fallback(c.fact));
  report.message = "규칙으로 선별한 변화예요. AI 분석을 사용할 수 없어요.";
  const key = process.env.WORKSPACE_OPENAI_KEY;
  if (!key) return report;
  // The model never sees search terms, URLs, screen names, credentials or property IDs.
  const facts = changes.map(({ fact, setting }) => ({
    id: fact.id,
    source: sources[metrics[fact.id][0]],
    metric: metrics[fact.id][1],
    unit: metrics[fact.id][2],
    previous: fact.previous,
    current: fact.value,
    priority: setting.priority,
    spikes: ["appActive", "webActive", "clicks"].includes(fact.id)
      ? spikes(fact.points).filter((p) => p.date >= fact.points[7].date)
      : [],
  }));
  try {
    const result = output.parse(
      await generate(
        JSON.stringify(facts),
        key,
        instructions,
        "analytics_brief",
        schema,
        1200,
        16000,
      ),
    );
    const seen = new Set<string>();
    const safe = result.notes
      .filter((n) => {
        if (
          !facts.some((f) => n.id === f.id) ||
          seen.has(n.id) ||
          [n.action, n.hypothesis].some(
            (v) => !v.trim() || v.length > 130 || /[\d%<>@]|https?:/i.test(v),
          )
        )
          return false;
        seen.add(n.id);
        return true;
      })
      .slice(0, 3);
    if (!safe.length) return report;
    report.notes = await Promise.all(
      safe.map(async ({ id, hypothesis, action, dimension, highlight }) => {
        const fact = changes.find((x) => x.fact.id === id)!.fact;
        const source = metrics[fact.id][0];
        const snapshot = board.snapshots[source]!;
        const detail =
          dimension === "none" || !token
            ? undefined
            : await drilldown(await token, snapshot, fact.id, dimension).catch(
                () => undefined,
              );
        return {
          fact,
          action,
          hypothesis,
          detail,
          highlight: facts
            .find((f) => f.id === id)
            ?.spikes.find((p) => p.date === highlight)?.date,
        };
      }),
    );
    report.ai = true;
    report.message =
      "최근 7일을 직전 7일과 비교했어요. 가설은 확인이 필요해요.";
  } catch {
    /* Keep deterministic evidence if the model is unavailable. */
  }
  return report;
}
