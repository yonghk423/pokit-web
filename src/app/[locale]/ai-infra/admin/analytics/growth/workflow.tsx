import { useState } from "react";
import { PillButton, PillLink } from "@/components/pill-button";
import { dateIn } from "@/lib/analytics/model";
import {
  recorded,
  sample,
  type Growth,
  type Job,
  type Work,
} from "@/lib/analytics/growth/model";
import { dailyTasks, taskDefinitions } from "@/lib/analytics/growth/workflow";
import s from "./workflow.module.css";

function SymbolMark({ kind }: { kind: Job | "refresh" }) {
  if (kind === "refresh") {
    return (
      <svg
        aria-hidden="true"
        width="17"
        height="17"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
      >
        <path d="M20 5v6h-6M20 11a8 8 0 1 0-1.4 6.1" />
      </svg>
    );
  }
  return (
    <svg
      aria-hidden="true"
      width="56"
      height="56"
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinejoin="round"
    >
      {kind === "seo" && (
        <g transform="rotate(-24 32 32)">
          <circle cx="32" cy="32" r="24" />
          <ellipse cx="32" cy="32" rx="13" ry="24" />
          <path d="M32 8v48M8 32h48M12 19q20 7 40 0M12 45q20-7 40 0" />
          <path d="M12 25C-19 40 53 44 62 33q3-5-10-8" strokeWidth="2.5" />
          <circle cx="8" cy="35" r="3.4" fill="currentColor" />
        </g>
      )}
      {(kind === "extra" || kind === "gemini") && (
        <>
          <path d="M19 44q7 12 25 8l11 5-3-9q9-6 7-16-1-6-8-10" />
          <path d="M5 26C6 2 49 1 50 24q0 18-26 19l-13 7 3-10q-9-5-9-14Z" />
          <path
            fill="currentColor"
            d="M28 13c1 8 4 11 12 12-8 1-11 4-12 12-1-8-4-11-12-12 8-1 11-4 12-12Z"
          />
          <path d="M53 5v12m-6-6h12" />
        </>
      )}
      {kind === "geo" && (
        <>
          <path d="M4 15q15-3 27 5 12-8 28-5v35q-16-3-28 5-12-8-27-5ZM31 20v35" />
          <path d="M9 23q10-1 17 3M9 29q10-1 17 3M9 35q10-1 17 3M9 41q6-1 11 1M37 45q7-4 17-3" />
          <path
            fill="var(--paper)"
            d="m36 39 2-10L54 6l7 5-16 23Zm2-10 7 5M51 10l7 5"
          />
          <path fill="currentColor" d="m36 39 1-5 4 2Z" />
        </>
      )}
    </svg>
  );
}

function Responses({ work }: { work: Work }) {
  return (
    <div className={s.responses}>
      {(["google", "chat"] as const).map((key) => {
        const { yes, n } = sample(work, key);
        const missed = work.fixed.length - n;
        return (
          <div key={key} data-metric={key}>
            <span>{key === "google" ? "Google AI Mode" : "ChatGPT"}</span>
            <span
              className={s.marks}
              style={{ color: "var(--current)" }}
              aria-hidden="true"
            >
              {work.fixed.map((probe, index) => {
                const value = probe[key];
                const label =
                  value == null ? "미측정" : value ? "추천" : "추천 없음";
                return (
                  <i
                    key={index}
                    data-value={value == null ? "missing" : String(value)}
                    title={probe.question + " · " + label}
                  />
                );
              })}
            </span>
            <span>
              {n ? (
                <>
                  응답 <b>{n}</b>건 중 <b>{yes}</b>건 추천
                </>
              ) : (
                "응답 미확인"
              )}
              {missed > 0 && " · 미측정 " + missed + "건"}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function DailyWorkflow({
  data,
  onCompare,
  refresh,
  busy,
  error,
}: {
  data?: Growth;
  onCompare: (day: string, guide?: string, showGemini?: boolean) => void;
  refresh: () => void;
  busy: boolean;
  error: boolean;
}) {
  const [selected, pick] = useState("");
  const [stage, choose] = useState<Job>();
  if (!data) {
    return (
      <section className={s.flow} aria-label="날짜별 AI 작업">
        <div className={s.heading}>
          <h2>AI 작업 기록</h2>
        </div>
        <ul className={s.track}>
          {taskDefinitions.map(({ job, name, source }) => (
            <li key={job} className={s.task}>
              <SymbolMark kind={job} />
              <div>
                <small>{source}</small>
                <strong>{name}</strong>
              </div>
            </li>
          ))}
        </ul>
        <div className={s.result} role="status">
          {error ? (
            <>
              작업 기록을 불러오지 못했어요.
              <PillButton
                leadingIcon={<SymbolMark kind="refresh" />}
                onClick={refresh}
              >
                SEO · GEO 다시 불러오기
              </PillButton>
            </>
          ) : (
            "AI 작업 기록을 불러오는 중이에요."
          )}
        </div>
      </section>
    );
  }
  const days = data.work.filter((w) => !w.historical).reverse();
  const today = dateIn("Asia/Seoul");
  const work = days.find((w) => w.date === selected) ?? days[0];
  if (!work) return null;
  const tasks = dailyTasks(data, work);
  const active =
    tasks.find((t) => t.job === stage) ??
    tasks.find((t) => t.state === "running") ??
    tasks.find((t) => t.job === "geo" && recorded(work)) ??
    tasks.find((t) => t.state) ??
    tasks[0];
  const current = work.date === today;
  const showGeo =
    active.job === "geo" &&
    active.state !== "failed" &&
    active.state !== "running";
  const hasGuide = showGeo && work.guides.length === 1;
  const showGemini = active.job === "gemini" && !!work.gemini?.length;
  const changeSummary =
    showGeo &&
    active.facts.find((f) => f.startsWith("가이드 1 · "))?.split(" / ")[0];

  return (
    <section className={s.flow} aria-label="날짜별 AI 작업">
      <div className={s.top}>
        <div className={s.heading}>
          <h2>
            {current
              ? "오늘의 AI 작업"
              : selected
                ? "날짜별 AI 작업"
                : "최근 AI 작업"}
          </h2>
          <small>최종 기록 · 한국 시간</small>
        </div>
        <div className={s.tools}>
          <select
            aria-label="AI 작업 날짜"
            value={work.date}
            onChange={(e) => {
              pick(e.target.value === days[0].date ? "" : e.target.value);
              choose(undefined);
            }}
          >
            {days.map((d) => (
              <option key={d.date} value={d.date}>
                {d.date}
              </option>
            ))}
          </select>
          <PillButton
            leadingIcon={<SymbolMark kind="refresh" />}
            aria-label="AI 작업 새로고침"
            title="AI 작업 새로고침"
            disabled={busy}
            aria-busy={busy}
            onClick={refresh}
          />
        </div>
      </div>
      {error ? (
        <p role="status">
          새 기록을 불러오지 못해 마지막으로 확인한 결과를 표시해요.
        </p>
      ) : (
        !selected &&
        !current && (
          <p role="status">
            오늘은 아직 기록이 없어 가장 최근 작업을 표시해요.
          </p>
        )
      )}
      <ol className={s.track}>
        {tasks.map((task) => (
          <li key={task.job}>
            <PillButton
              className={s.step}
              leadingIcon={<SymbolMark kind={task.job} />}
              aria-pressed={task.job === active.job}
              aria-controls="workflow-result"
              onClick={() => choose(task.job)}
            >
              <span className={s.meta}>
                {task.time && (
                  <time dateTime={work.date + "T" + task.time + ":00+09:00"}>
                    {task.time}
                  </time>
                )}
                <span className={s.status} data-state={task.state}>
                  {task.status}
                </span>
              </span>
              <strong>{task.name}</strong>
              <span className={s.summary}>{task.summary}</span>
            </PillButton>
          </li>
        ))}
      </ol>
      <div className={s.result} id="workflow-result">
        <div aria-live="polite">
          <strong>{active.title}</strong>
          {changeSummary && <p>{changeSummary}</p>}
          {showGeo && work.fixed.length > 0 ? (
            <Responses work={work} />
          ) : (
            <p>{active.description}</p>
          )}
          {!!active.facts.length && (
            <details key={work.date + active.job}>
              <summary>검증 내용 보기</summary>
              {active.facts.map((fact, i) => (
                <p key={i}>{fact}</p>
              ))}
            </details>
          )}
        </div>
        <div className={s.actions}>
          {hasGuide && (
            <PillLink
              href={"/ko/articles/" + work.guides[0]}
              target="_blank"
              rel="noopener"
            >
              가이드 보기 ↗
            </PillLink>
          )}
          <PillButton
            onClick={() =>
              onCompare(
                work.date,
                hasGuide ? work.guides[0] : undefined,
                showGemini,
              )
            }
          >
            {showGemini ? "질문과 인용 URL 보기 ↓" : "작업과 성과 보기 ↓"}
          </PillButton>
        </div>
      </div>
    </section>
  );
}
