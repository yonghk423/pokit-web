"use client";
import {
  LineChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  ReferenceLine,
} from "recharts";
import { useEffect, useState } from "react";
import { PillButton, PillLink } from "@/components/pill-button";
import {
  labels,
  actions,
  toolNames,
  proposals,
  type AgentState,
  type Run,
  type Goal,
  type IndexCheck,
  type MapCheck,
} from "@/lib/analytics/growth/agent";
import s from "./agent-panel.module.css";

const fmt = (v: number | null) =>
  v == null
    ? "미측정"
    : v.toLocaleString("ko-KR", { maximumFractionDigits: 1 });
const endpoint = "/api/analytics/agent";
const ids = Object.keys(labels) as Goal[];
function Goals({ run, history }: { run: Run; history: Run[] }) {
  const [key, select] = useState<Goal>(run.decision.priority);
  const focus = run.metrics.find((m) => m.id === key)!;
  const values = history
    .slice()
    .reverse()
    .map((h) => ({
      day: h.date,
      value: h.metrics.find((m) => m.id === key)?.rate ?? null,
    }));
  const percent = (n: number) => Math.min(100, Math.max(0, n));
  return (
    <>
      <div className={s.cards}>
        {run.metrics.map((m) => (
          <PillButton
            key={m.id}
            className={s.card}
            aria-pressed={key === m.id}
            onClick={() => select(m.id)}
          >
            <span>{labels[m.id]}</span>
            <strong>
              {fmt(m.rate)}
              {m.rate != null ? "%" : ""}
            </strong>
            <svg viewBox="0 0 100 5" aria-hidden="true">
              <rect width={100} height={5} rx={2} fill="var(--edge)" />
              <rect
                width={percent(m.attainment ?? 0)}
                height={5}
                rx={2}
                fill="var(--color-library-focus)"
              />
            </svg>
            <small>
              목표 {m.target}% ·{" "}
              {m.attainment == null ? "대기" : fmt(m.attainment) + "% 달성"}
            </small>
          </PillButton>
        ))}
      </div>
      <p>
        {labels[key]} ·{" "}
        {key === "store"
          ? "Google 자연 검색 세션 중 App Store로 이동한 비율"
          : key === "geo"
            ? "Google AI와 ChatGPT 고정 질문의 측정 응답 중 추천 비율"
            : "직전 28일 " +
              fmt(focus.prev) +
              " → 최근 28일 " +
              fmt(focus.value) +
              " · 증가율"}
        　
        {focus.rate == null
          ? "비교 자료 부족"
          : focus.rate >= focus.target
            ? "목표 도달"
            : "목표까지 " + fmt(focus.target - focus.rate) + "%p"}
      </p>
      <details>
        <summary>목표 추이 · 저장된 평가 {values.length}회</summary>
        <div
          className={s.history}
          style={{ height: 110 }}
          aria-label={labels[key] + " 평가 추이"}
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={values}
              margin={{ top: 12, left: 12, right: 12, bottom: 12 }}
            >
              <XAxis dataKey="day" hide />
              <YAxis hide domain={["auto", "auto"]} />
              <Tooltip isAnimationActive={false} />
              <ReferenceLine
                y={focus.target}
                ifOverflow="extendDomain"
                stroke="var(--color-indigo)"
                strokeDasharray="5 5"
              />
              <Line
                dataKey="value"
                name="실제"
                unit="%"
                type="monotone"
                stroke="var(--color-library-focus)"
                dot={{ r: 4, fill: "var(--color-library-focus)" }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <small>
          {values[0].day} ~ {values.at(-1)?.day} · 점선은 선택한 평가의
          목표예요. 기록이 쌓이면 추세선이 이어져요.
        </small>
      </details>
    </>
  );
}
function Inspection({
  checks,
  maps,
}: {
  checks: IndexCheck[];
  maps: MapCheck[] | null;
}) {
  return (
    <>
      <h3>URL 색인 상태</h3>
      {checks.map((c) => (
        <div className={s.entry} key={c.path}>
          <a href={c.path} target="_blank" rel="noopener">
            {c.path} ↗
          </a>
          <b>
            {c.status === "PASS"
              ? "색인 확인"
              : c.status === "FAIL"
                ? "색인 문제"
                : "확인 필요"}{" "}
            · {c.coverage}
          </b>
          <small>
            최근 크롤링 {c.crawled ?? "—"} · robots {c.robots} · 수집 {c.fetch}{" "}
            · 대표 URL{" "}
            {c.canonical == null ? "미확인" : c.canonical ? "일치" : "다름"}
          </small>
        </div>
      ))}
      {!checks.length && <p>조회한 색인 정보가 없어요.</p>}
      <h3>등록된 사이트맵</h3>
      {maps?.map((m) => (
        <div key={m.path} className={s.entry}>
          <a href={m.path} target="_blank" rel="noopener">
            {m.path} ↗
          </a>
          <b>
            제출 {fmt(m.submitted)} · 오류 {m.errors} · 경고 {m.warnings}
          </b>
          <small>
            {m.pending
              ? "처리 대기"
              : "마지막 다운로드 " + (m.last ?? "미확인")}
          </small>
        </div>
      ))}
      {!maps?.length && (
        <p>{maps ? "등록된 사이트맵이 없어요." : "사이트맵 조회 지연"}</p>
      )}
      <small>
        Google에 저장된 색인 상태예요. 제출 수는 색인된 페이지 수와 다를 수
        있어요.
      </small>
    </>
  );
}
const clock = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function Today({ today }: { today: AgentState["today"] }) {
  return (
    <section className={s.panel} aria-labelledby="activity-heading">
      <div className={s.row}>
        <h2 id="activity-heading">오늘 AI가 한 일</h2>
        <small>{today.day} · 한국 시간 · 작업별 최종 기록</small>
      </div>
      {today.entries.length === 0 ? (
        <p>오늘 저장된 작업 기록이 아직 없어요.</p>
      ) : (
        <ol className={s.timeline}>
          {today.entries.map((item) => (
            <li key={item.title}>
              <time dateTime={item.time}>
                {clock.format(new Date(item.time))}
              </time>
              <div className={s.event}>
                <div className={s.eventTitle}>
                  <h3>{item.title}</h3>
                  <span data-attention={item.attention}>{item.status}</span>
                </div>
                <p>{item.summary}</p>
                {item.evidence.length > 0 && (
                  <details>
                    <summary>세부 기록 보기</summary>
                    {item.evidence.map((line, i) => (
                      <p key={i}>{line}</p>
                    ))}
                  </details>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
export default function AgentPanel({
  admin,
  onGrowth,
}: {
  admin: boolean;
  onGrowth: () => void;
}) {
  const [state, set] = useState<AgentState>(),
    [day, pick] = useState(""),
    [notice, message] = useState(""),
    [busy, wait] = useState(false),
    [manual, result] = useState<{
      check: IndexCheck;
      sitemaps: MapCheck[] | null;
    }>();
  useEffect(() => {
    const ac = new AbortController();
    fetch(endpoint, { signal: ac.signal })
      .then((r) => r.json())
      .then((d) => {
        if (!d.runs) throw Error();
        set(d);
      })
      .catch(() => {
        if (!ac.signal.aborted)
          message("성장 에이전트 기록을 불러오지 못했어요.");
      });
    return () => ac.abort();
  }, []);
  async function post(body: object) {
    wait(true);
    message("");
    try {
      const r = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) {
        message(
          r.status === 409
            ? "이미 결정했거나 기한이 지났어요."
            : "권한 또는 입력값과 연결 상태를 확인해 주세요.",
        );
        return;
      }
      const d = await r.json();
      if (d.check) result(d);
      else set(d);
      message(d.check ? "조회했어요." : "저장했어요. 다음 작업부터 반영돼요.");
    } catch {
      message("요청에 실패했어요.");
    } finally {
      wait(false);
    }
  }
  const r = state?.runs.find((v) => v.date === day) ?? state?.runs[0];
  if (!state)
    return (
      <p role="status">{notice || "오늘의 작업 기록을 불러오고 있어요."}</p>
    );
  if (!r)
    return (
      <>
        <Today today={state.today} />
        <p>첫 성장 평가를 기다리고 있어요.</p>
      </>
    );
  const d = r.decision,
    vote = state.votes[r.date];
  return (
    <>
      <Today today={state.today} />
      <section className={s.panel}>
        <div className={s.row}>
          <div>
            <b className={s.eyebrow}>POKIT　/　GROWTH AGENT</b>
            <h2>성장 목표와 전략</h2>
          </div>
          <select
            aria-label="에이전트 평가일"
            value={r.date}
            onChange={(e) => pick(e.target.value)}
          >
            {state.runs.map((v) => (
              <option key={v.date} value={v.date}>
                {v.date} · {actions[v.decision.action]}
              </option>
            ))}
          </select>
        </div>
        <div className={s.hero}>
          <small>
            {r.ai ? r.model : "규칙 기반"} · {labels[d.priority]} 우선 ·{" "}
            {r.target} 작업 제안
          </small>
          <h3>{actions[d.action]}</h3>
          <p>{d.summary}</p>
          <p>{d.reason}</p>
        </div>
        <div className={s.row}>
          <h3>28일 성장 목표</h3>
          <small>
            {state.configured ? "목표 설정 저장됨" : "제안 목표"} · 평가 시점
            기준
          </small>
        </div>
        <Goals
          key={r.date}
          run={r}
          history={state.runs.filter((v) => v.date <= r.date)}
        />
        <div className={s.route}>
          {[
            ["목표", labels[d.priority]],
            ["추가 조사", r.traces.length + "개 도구"],
            ["계획", actions[d.action]],
            ["다음 검증", r.target],
          ].map(([title, v]) => (
            <div key={title}>
              <small>{title}</small>
              <b>{v}</b>
            </div>
          ))}
        </div>
        <div className={s.split}>
          <div>
            <h3>실험과 중단 조건</h3>
            <p>{d.experiment}</p>
            <p>{d.stop}</p>
          </div>
          <div>
            <h3>운영자 판단 {d.proposal === "none" ? "0건" : "1건"}</h3>
            <b>{proposals[d.proposal]}</b>
            {d.proposal !== "none" && (
              <>
                <p>{d.request}</p>
                <small>
                  {vote === "approve"
                    ? "검토안 작성 승인"
                    : vote === "reject"
                      ? "보류 결정"
                      : "검토 대기"}{" "}
                  · 승인은 검토안 작성에만 적용돼요.
                </small>
                {admin && !vote && (
                  <div className={s.row}>
                    {(["approve", "reject"] as const).map((v) => (
                      <PillButton
                        key={v}
                        disabled={busy}
                        onClick={() =>
                          post({ action: "vote", date: r.date, vote: v })
                        }
                      >
                        {v === "approve" ? "검토안 승인" : "보류"}
                      </PillButton>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
        <details open>
          <summary>
            {r.selected ? "AI가 선택한 조사" : "기본 조사"} ·{" "}
            {r.traces.map((t) => toolNames[t.tool]).join(" / ")}
          </summary>
          {r.traces.map((t) => (
            <div className={s.entry} key={t.tool}>
              <b>{toolNames[t.tool]}</b>
              <small>
                {!t.ok
                  ? "조회 지연"
                  : t.tool.startsWith("inspect")
                    ? "아래 색인 결과에서 확인"
                    : t.rows.length
                      ? "직전 → 최근 7일"
                      : "자료 없음"}
              </small>
              {t.rows.map((a, i) => (
                <span key={i}>
                  {a.label}　{a.before ?? "—"} → {a.value}
                </span>
              ))}
            </div>
          ))}
        </details>
        <details open>
          <summary>
            Search Console · 색인{" "}
            {r.checks.filter((c) => c.status === "PASS").length}/
            {r.checks.length} 확인 · 사이트맵 {r.sitemaps?.length ?? "—"}개
          </summary>
          <Inspection checks={r.checks} maps={r.sitemaps} />
        </details>
        <details>
          <summary>AI 메모리 · 최근 평가와 결정</summary>
          {r.outcomes.map((o) => (
            <div className={s.entry} key={o.day}>
              <b>
                {o.day} · {actions[o.action]}
              </b>
              <small>
                {o.applied ? "적용 보고" : "적용 미확인"} ·{" "}
                {o.verified === "confirmed" ? "변경 확인" : "검증 보류"}
              </small>
              {o.points.map((pt) => (
                <span key={pt.days}>
                  {pt.days}일 · {pt.status}
                  {pt.clickChange != null ? " (" + pt.clickChange + ")" : ""}
                </span>
              ))}
            </div>
          ))}
          {state.runs.map((v) => (
            <div className={s.entry} key={v.date}>
              <b>
                {v.date} · {actions[v.decision.action]}
              </b>
              <span>{v.decision.memory}</span>
            </div>
          ))}
        </details>
        {admin && (
          <details>
            <summary>목표 설정과 개별 URL 검사</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                post({
                  action: "targets",
                  targets: Object.fromEntries(
                    ids.map((k) => [k, Number(fd.get(k))]),
                  ),
                });
              }}
            >
              <div className={s.cards}>
                {ids.map((k) => (
                  <label key={k}>
                    {labels[k]} (%)
                    <input
                      type="number"
                      name={k}
                      step="0.1"
                      min="0.1"
                      max={k === "geo" || k === "store" ? 100 : 1000}
                      defaultValue={state.targets[k]}
                      required
                    />
                  </label>
                ))}
              </div>
              <PillButton type="submit" disabled={busy}>
                목표 저장
              </PillButton>
            </form>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                result(undefined);
                const path = String(new FormData(e.currentTarget).get("path"))
                  .trim()
                  .replace(/^https:\/\/www\.pokitstory\.com\//, "/");
                post({ action: "inspect", path });
              }}
            >
              <label>
                공개 앱·기사 경로
                <input required name="path" defaultValue="/ko/app" />
              </label>
              <PillButton type="submit" disabled={busy}>
                색인과 사이트맵 조회
              </PillButton>
            </form>
            {manual && (
              <Inspection checks={[manual.check]} maps={manual.sitemaps} />
            )}
          </details>
        )}
        {notice && <p role="status">{notice}</p>}
        <div className={s.row}>
          <small>한국 시간 19시 30분 조사 · 20시 전략 수립</small>
          <PillLink
            href="#growth"
            onNavigate={(e) => {
              e.preventDefault();
              onGrowth();
            }}
          >
            전략과 실행 검증 보기
          </PillLink>
        </div>
      </section>
    </>
  );
}
