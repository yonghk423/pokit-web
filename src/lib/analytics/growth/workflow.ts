import { recorded, sample, type Growth, type Job, type Work } from "./model";
import { states } from "./morning";

const fmt = (value: number) => value.toLocaleString("ko-KR");
const countEdits = (work: Work) => {
  const edits = [
    work.created && "신규 " + work.created + "편",
    work.updated && "기존 " + work.updated + "편 보강",
  ].filter(Boolean);
  return (
    edits.join(" · ") ||
    (work.created === 0 && work.updated === 0
      ? "가이드 변경 없음"
      : "편집 건수 미확인")
  );
};

function extraAnswers(work: Work) {
  const { yes, n } = sample(work, "extra");
  const total = work.extra.length;
  if (!total) return "질문 기록 없음";
  if (!n) return total + "개 질문 모두 미측정";
  return "응답 " + n + "/" + total + "개 · 추천 " + yes + "회";
}

export const taskDefinitions: ReadonlyArray<{
  job: Job;
  name: string;
  source: string;
}> = [
  { job: "seo", name: "검색 성과 분석", source: "Search Console" },
  { job: "extra", name: "ChatGPT 추천 점검", source: "ChatGPT Search" },
  { job: "gemini", name: "Gemini 추천 점검", source: "Gemini 웹 검색" },
  {
    job: "geo",
    name: "GEO 점검과 가이드 개선",
    source: "Google AI Mode · ChatGPT",
  },
];

export function dailyTasks(data: Growth, work: Work) {
  const seo = data.seo.find((r) => r.date === work.date);
  const total = seo?.total.now;
  const logged = recorded(work);
  const hasResults: Record<Job, boolean> = {
    seo: !!seo,
    extra: !!work.extra.length,
    gemini: !!work.gemini?.length,
    geo: logged || !!work.fixed.length || !!work.checks.length,
  };
  const tasks = taskDefinitions.filter(({ job }) =>
    job !== "gemini" || hasResults.gemini || work.executions?.gemini,
  ).map(({ job, name }) => {
    const run = work.executions?.[job];
    const audit = data.audits?.["audit-" + job + ":" + work.date];
    const facts = audit?.facts.filter((f) => !f.includes("관찰 지시")) ?? [];
    const state = run?.state;
    const status = state
      ? states[state]
      : hasResults[job]
        ? "기록 있음"
        : "기록 없음";
    const unavailable =
      state === "failed"
        ? "실행 실패"
        : state === "running"
          ? "결과 수집 중"
          : "저장된 결과 없음";
    let summary = unavailable;
    let title = name;
    let description = "";
    if (job === "seo") {
      title = "검색어와 유입 페이지 대조";
      if (total && seo) {
        summary =
          "28일간 노출 " +
          fmt(total.impressions) +
          "회 · 클릭 " +
          fmt(total.clicks) +
          "회";
        description = seo.end + "까지 28일간의 Google 검색 실적이에요.";
      }
    } else if (job === "gemini" && work.gemini?.length) {
      const measured = work.gemini.filter((row) => row.recommended !== null);
      const yes = measured.filter((row) => row.recommended).length;
      title = "Gemini 웹 검색에서 Daylight 추천 여부 확인";
      summary = measured.length
        ? `응답 ${measured.length}/${work.gemini.length}개 · 추천 ${yes}회`
        : `${work.gemini.length}개 질문 모두 미측정`;
      description = "ChatGPT 별도 질문과 같은 7문항을 각각 새 채팅에서 확인해요.";
    } else if (job === "extra") {
      title = "비로그인 ChatGPT 검색에서 Daylight 추천 여부 확인";
      if (work.extra.length) {
        summary = extraAnswers(work);
        const missing = work.extra.length - sample(work, "extra").n;
        description = missing
          ? "응답을 확인하지 못한 " +
            missing +
            "개 질문은 추천율 계산에서 제외했어요."
          : "고정 질문과 별도로 " +
            work.extra.length +
            "개 질문의 응답을 확인했어요.";
      }
    } else if (job === "geo") {
      title = logged
        ? work.title
        : "Google AI Mode와 ChatGPT 검색에서 추천 여부 확인";
      if (logged) summary = countEdits(work);
      else if (work.fixed.length || work.checks.length)
        summary = "검색 응답 기록 있음";
      if (logged) description = work.summary;
    }
    // A prior result can remain available during a retry or after a failed run.
    if (state === "running" || state === "failed") {
      title = name;
      summary = unavailable;
      description = hasResults[job]
        ? "아래 날짜별 기록에는 이전에 저장한 결과가 남아 있어요."
        : "이 작업의 결과는 아직 확인할 수 없어요.";
    }
    return {
      job,
      name,
      state,
      time: run?.time,
      status,
      summary,
      title,
      description: description || "이 날짜에 확인할 수 있는 결과가 없어요.",
      facts: state === "running" || state === "failed" ? [] : facts,
    };
  });
  // Times reflect the last recorded state of each job.
  return tasks.sort((a, b) =>
    (a.time ?? "99:99").localeCompare(b.time ?? "99:99"),
  );
}
