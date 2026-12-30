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
import { dailyTasks } from "@/lib/analytics/growth/workflow";
import s from "./workflow.module.css";

function SymbolMark({ kind }: { kind: Job | "refresh" }) {
  return (
    <svg
      aria-hidden="true"
      width={kind === "refresh" ? 17 : 21}
      height={kind === "refresh" ? 17 : 21}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {kind === "seo" && (
        <>
          <circle cx="10.5" cy="10.5" r="7.5" />
          <path d="m16 16 5 5M7 12l3-3 2 2 2-2" />
        </>
      )}
      {kind === "extra" && (
        <>
          <path d="M7 4h10a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4h-7l-6 3v-4a4 4 0 0 1-1-3V8a4 4 0 0 1 4-4Z" />
          <path d="M8 11h.1M12 11h.1M16 11h.1" strokeWidth="2.5" />
        </>
      )}
      {kind === "geo" && (
        <path d="M12 4H6a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-6M9 12l9-9a2.1 2.1 0 0 1 3 3l-9 9-4 1 1-4Zm7-7 3 3" />
      )}
      {kind === "refresh" && <path d="M20 5v6h-6M20 11a8 8 0 1 0-1.4 6.1" />}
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
          <div key={key}>
            <span>{key === "google" ? "Google AI Mode" : "ChatGPT"}</span>
            <span className={s.marks} aria-hidden="true">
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
              {n ? "응답 " + n + "건 중 " + yes + "건 추천" : "응답 미확인"}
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
  data: Growth;
  onCompare: (day: string, guide?: string) => void;
  refresh: () => void;
  busy: boolean;
  error: boolean;
}) {
  const [selected, pick] = useState("");
  const [stage, choose] = useState<Job>();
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
              onCompare(work.date, hasGuide ? work.guides[0] : undefined)
            }
          >
            작업과 성과 보기 ↓
          </PillButton>
        </div>
      </div>
    </section>
  );
}
