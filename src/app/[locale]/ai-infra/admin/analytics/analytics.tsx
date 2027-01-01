"use client";

import dynamic from "next/dynamic";
import { Activity, useCallback, useEffect, useRef, useState } from "react";
import { PillButton } from "@/components/pill-button";
import {
  delta,
  evidence,
  format,
  metrics,
  periods,
  periodLabel,
  range,
  sourceIds,
  sources,
  stale,
  type Board,
  type Evidence,
  type Id,
  type Period,
  type Settings,
  type Source,
} from "@/lib/analytics/model";
import { Plot, Detail, Ranking, changeColor } from "./chart";
import { SettingsDialog } from "./settings";
import styles from "./analytics.module.css";

const GrowthPanel = dynamic(() => import("./growth/panel"));
const Explorer = dynamic(() => import("./explore/explorer"));
const tabs = ["전체", "POKIT", "POKIT Story"] as const;
function stamp(date?: string) {
  return date
    ? new Intl.DateTimeFormat("ko-KR", {
        month: "numeric",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Seoul",
      }).format(new Date(date))
    : "수집 전";
}
function Masthead({ admin, date }: { admin: boolean; date: string }) {
  return (
    <header className={styles.masthead} lang="en">
      <div className={styles.logo}>
        <svg aria-hidden="true" viewBox="0 0 48 48" fill="currentColor">
          {Array.from({ length: 12 }, (_, i) => (
            <path
              key={i}
              d="M21 1h6l-1 18h-4Z"
              transform={`rotate(${i * 30} 24 24)`}
            />
          ))}
        </svg>
        <div>
          POKIT<small>{admin ? "ADMIN" : "ANALYTICS"}</small>
        </div>
      </div>
      <hgroup className={styles.title}>
        <h1>
          <span className="sr-only">AI Workflow</span>
          <svg
            aria-hidden="true"
            viewBox="0 0 101 11"
            fill="currentColor"
            fillRule="evenodd"
          >
            <path d="M0 11V2h1V1h1V0h4v1h1v1h1v9H6.5V7h-5v4Zm1.5-5.5h5V2.4h-1v-1h-3v1h-1ZM10 0h6v1.5h-2.2v8H16V11h-6V9.5h2.2v-8H10Z" />
            <path
              id="workflow-w"
              d="M23 0h1.5v8.5h1V7h1V4h2v3h1v1.5h1V0H32v10h-1v1h-2V9.5h-1V8h-1v1.5h-1V11h-2v-1h-1Z"
            />
            <path
              id="workflow-o"
              d="M34 1h1V0h6v1h1v9h-1v1h-6v-1h-1Zm1.5.5v8h5v-8Z"
            />
            <path d="M44 0h7v1h1v5h-2v1h1v2h1v2h-1.7V9h-1V7.5h-1V6h-2.8v5H44Zm1.5 1.5v3h5v-3ZM54 0h1.5v4.5H57V3h1.5V1.5H60V0h2v2h-1.5v1.5H59V5h-1v1h1v1.5h1.5V9H62v2h-2V9.5h-1.5V8H57V6h-1.5v5H54ZM64 0h7v1.5h-5.5V5H70v1.5h-4.5V11H64ZM73 0h1.5v9.5H80V11h-7Z" />
            <use href="#workflow-o" x="48" />
            <use href="#workflow-w" x="69" />
          </svg>
        </h1>
        <p>SEO &amp; GEO Automation</p>
      </hgroup>
      <div className={styles.date}>
        <small>
          DATE <span>KST</span>
        </small>
        <time dateTime={date}>{date.replaceAll("-", ".")}</time>
      </div>
    </header>
  );
}
const dashboardTabs = [
  { id: "growth", label: "검색·추천 성과" },
  { id: "overview", label: "앱·웹 지표" },
] as const;
type Tab = (typeof dashboardTabs)[number]["id"];

function linkedTab(): Tab {
  return (
    dashboardTabs.find((t) => "#" + t.id === location.hash)?.id ?? "growth"
  );
}
export function Analytics({ reportDate }: { reportDate: string }) {
  const [tab, setTab] = useState<Tab>("growth");
  const [metricsOpened, openMetrics] = useState(false);
  function activate(next: Tab) {
    setTab(next);
    if (next === "overview") openMetrics(true);
  }
  function switchTab(next: Tab) {
    if (next !== tab) {
      window.history.pushState(
        null,
        "",
        next === "growth" ? location.pathname + location.search : "#" + next,
      );
      activate(next);
    }
    document.getElementById("tab-" + next)?.focus();
  }

  const [board, setBoard] = useState<Board>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [edit, setEdit] = useState(false);
  const request = useRef<AbortController | null>(null);
  const entry = useRef("");
  const clear = useCallback(() => {
    request.current?.abort();
    setBoard(undefined);
    setEdit(false);
    setError("");
    setMessage("");
    setBusy("");
  }, []);
  const send = useCallback(
    async (action: "view" | "save" | "run", settings?: Settings) => {
      request.current?.abort();
      const ctrl = new AbortController();
      request.current = ctrl;
      setBusy(action);
      setError("");
      setMessage("");

      try {
        const response = await fetch("/api/analytics", {
          method: "POST",
          credentials: "same-origin",
          redirect: "error",
          cache: "no-store",
          headers: {
            "Content-Type": "application/json",
            ...(entry.current && action === "view"
              ? { Authorization: "Bearer " + entry.current }
              : {}),
          },
          body: JSON.stringify({ action, settings }),
          signal: ctrl.signal,
        });
        const data = await response.json();
        if (ctrl.signal.aborted) return;
        if (!response.ok) {
          if (response.status === 401) {
            setBoard(undefined);
            setEdit(false);
            entry.current = "";
            if (action === "view") {
              setError("연결을 확인하고 다시 시도해 주세요.");
              return;
            }
          }
          setError(data.error ?? "잠시 후 다시 시도해 주세요.");
          return;
        }
        entry.current = "";
        if (data.visitor) {
          try {
            const saved = JSON.parse(
              localStorage.getItem("pokit.dashboard.display") || "null",
            );
            if (
              Array.isArray(saved) &&
              saved.length === data.settings.widgets.length &&
              new Set(saved.map((w) => w.id)).size === saved.length
            ) {
              const widgets = saved.map((w) => {
                const source = data.settings.widgets.find(
                  (item: Settings["widgets"][number]) => item.id === w.id,
                );
                if (
                  !source ||
                  typeof w.visible !== "boolean" ||
                  !["line", "bar"].includes(w.chart)
                )
                  throw new Error();
                return { ...source, visible: w.visible, chart: w.chart };
              });
              data.settings.widgets = widgets;
            }
          } catch {
            /* Storage can be unavailable in private browsing. */
          }
        }
        setBoard(data);
        setEdit(false);
        if (action === "run") {
          const count = sourceIds.filter(
            (id) => data.snapshots[id]?.success && !data.snapshots[id]?.error,
          ).length;
          setMessage(
            !data.google
              ? count
                ? "저장된 자료를 확인했어요."
                : "수집된 자료가 아직 없어요."
              : count === 3
                ? "세 출처의 자료를 갱신했어요."
                : count + "곳 수집 성공 · 아래에서 연결 상태를 확인해 주세요.",
          );
        } else if (action === "save")
          setMessage(
            "설정을 저장했어요. 다음 수집부터 새 알림 기준을 적용해요.",
          );
      } catch {
        if (!ctrl.signal.aborted)
          setError("서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.");
      } finally {
        if (!ctrl.signal.aborted) {
          setBusy("");
        }
      }
    },
    [],
  );
  useEffect(() => {
    const show = () => {
      activate(linkedTab());
      const match = /^#open=([\w-]{43})$/.exec(window.location.hash);
      if (match) {
        entry.current = match[1];
        window.history.replaceState(
          window.history.state,
          "",
          window.location.pathname,
        );
      }
      void send("view");
    };
    const initial = window.setTimeout(show, 0);
    const followLink = () => {
      if (window.location.hash.startsWith("#open=")) show();
      else activate(linkedTab());
    };
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) show();
    };
    window.addEventListener("pagehide", clear);
    window.addEventListener("pageshow", restore);
    window.addEventListener("hashchange", followLink);
    return () => {
      window.clearTimeout(initial);
      request.current?.abort();
      window.removeEventListener("pagehide", clear);
      window.removeEventListener("pageshow", restore);
      window.removeEventListener("hashchange", followLink);
    };
  }, [send, clear]);
  return (
    <div className={styles.root}>
      <Masthead admin={board?.visitor === false} date={reportDate} />
      <div
        className={styles.sections}
        role="tablist"
        aria-label="대시보드 보기"
      >
        {dashboardTabs.map(({ id, label }, index) => (
          <PillButton
            key={id}
            id={"tab-" + id}
            role="tab"
            aria-controls={"panel-" + id}
            aria-selected={tab === id}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => switchTab(id)}
            onKeyDown={(e) => {
              if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key))
                return;
              e.preventDefault();
              const count = dashboardTabs.length;
              const next =
                e.key === "Home"
                  ? 0
                  : e.key === "End"
                    ? count - 1
                    : (index + (e.key === "ArrowLeft" ? -1 : 1) + count) %
                      count;
              switchTab(dashboardTabs[next].id);
            }}
          >
            <span>{label}</span>
          </PillButton>
        ))}
      </div>
      <div
        role="tabpanel"
        id="panel-growth"
        aria-labelledby="tab-growth"
        hidden={tab !== "growth"}
      >
        <GrowthPanel
          active={tab === "growth"}
          web={board?.snapshots.web}
          loading={!board && !error}
          reload={() => send("view")}
          admin={board?.visitor === false}
        />
      </div>
      <div
        role="tabpanel"
        id="panel-overview"
        aria-labelledby="tab-overview"
        hidden={tab !== "overview"}
      >
        {!board ? (
          error ? (
            <div className={styles.notice}>
              <p role="alert">{error}</p>
              <PillButton onClick={() => send("view")}>다시 시도</PillButton>
            </div>
          ) : (
            <p className={styles.notice} role="status">
              지표를 불러오고 있어요…
            </p>
          )
        ) : (
          <>
            <div className={styles.overviewHeader}>
              <p>
                {board.visitor
                  ? "Google Analytics · Search Console"
                  : board.scheduled && board.google
                    ? "매일 오전 9시 예약 · 한국 시간"
                    : board.snapshots.search?.success
                      ? "로컬 동기화 · 한국 시간"
                      : "자동 수집 연결 대기"}
                　·　최근 실행 {stamp(board.snapshots.search?.checked)}
              </p>

              <div className={styles.group}>
                <PillButton
                  disabled={!!busy}
                  onClick={() => {
                    setError("");
                    setEdit(true);
                  }}
                >
                  지표 편집
                </PillButton>
                <PillButton
                  disabled={!!busy}
                  className={styles.primary}
                  onClick={() => send(board.visitor ? "view" : "run")}
                >
                  {board.visitor
                    ? busy
                      ? "조회 중…"
                      : "새로고침"
                    : busy === "run"
                      ? "수집 중…"
                      : board.google
                        ? "지금 수집"
                        : "저장 자료 확인"}
                </PillButton>
              </div>
            </div>
            {!edit && error && <p role="alert">{error}</p>}
            <div role="status">{message}</div>
            {metricsOpened && (
              <Activity mode={tab === "overview" ? "visible" : "hidden"}>
                <Overview board={board} />
              </Activity>
            )}
          </>
        )}
      </div>
      <footer className={styles.imprint}>
        <span className={styles.barcode} aria-hidden="true" />
        <span lang="en">
          Google Analytics 4 <span>×</span> Search Console
        </span>
        <span aria-hidden="true">{tab === "growth" ? "01" : "02"} / 02</span>
      </footer>
      {board && edit && (
        <SettingsDialog
          settings={board.settings}
          close={() => {
            setEdit(false);
            setError("");
          }}
          visitor={board.visitor}
          save={(s) => {
            if (!board.visitor) return void send("save", s);
            setBoard({ ...board, settings: s });
            setEdit(false);
            try {
              localStorage.setItem(
                "pokit.dashboard.display",
                JSON.stringify(
                  s.widgets.map(({ id, chart, visible }) => ({
                    id,
                    chart,
                    visible,
                  })),
                ),
              );
              setMessage("이 브라우저에 표시 설정을 저장했어요.");
            } catch {
              setMessage("지금 열린 화면에만 적용했어요.");
            }
          }}
          busy={!!busy}
          error={error}
        />
      )}
    </div>
  );
}

function Overview({ board }: { board: Board }) {
  const [tab, setTab] = useState<(typeof tabs)[number]>("전체");
  const [period, setPeriod] = useState<Period>(7);
  const [selected, select] = useState<Id>();
  const [fixed, pin] = useState<Evidence>();
  const [day, setDay] = useState("");
  const chart = useRef<HTMLElement>(null);
  const includes = (s: Source) =>
    tab === "전체" || (tab === "POKIT" ? s === "app" : s !== "app");
  const widgets = board.settings.widgets.filter(
    (w) => w.visible && includes(metrics[w.id][0]),
  );
  const widget =
    widgets.find((w) => w.id === selected) ??
    widgets.find((w) => board.snapshots[metrics[w.id][0]]?.end) ??
    widgets[0];
  const current =
    fixed ??
    (widget &&
      evidence(board.snapshots[metrics[widget.id][0]], widget.id, period));
  const report = board.reports.find((r) => r.day === day) ?? board.reports[0];
  const alerts = report?.alerts.filter((f) => includes(metrics[f.id][0])) ?? [];
  function show(fact: Evidence) {
    pin(fact);
    chart.current?.focus();
    chart.current?.scrollIntoView({ block: "nearest" });
  }
  return (
    <>
      <nav className={styles.toolbar} aria-label="대시보드 필터">
        <div className={styles.group}>
          {tabs.map((label) => (
            <PillButton
              key={label}
              aria-pressed={tab === label}
              onClick={() => {
                setTab(label);
                pin(undefined);
              }}
            >
              {label}
            </PillButton>
          ))}
        </div>
        <div className={styles.group}>
          {periods.map((n) => (
            <PillButton
              key={n}
              aria-pressed={period === n && !fixed}
              onClick={() => {
                setPeriod(n);
                pin(undefined);
              }}
            >
              {periodLabel(n)}
            </PillButton>
          ))}
        </div>
      </nav>
      <div className={styles.cards}>
        {widgets.map((w) => {
          const [source, name] = metrics[w.id];
          const s = board.snapshots[source];
          const fact = evidence(s, w.id, period);
          return (
            <PillButton
              key={w.id}
              className={styles.card}
              data-metric={w.id}
              leadingIcon={false}
              aria-pressed={!fixed && widget?.id === w.id}
              onClick={() => {
                pin(undefined);
                select(w.id);
              }}
            >
              <span className={styles.row}>
                <small>{sources[source]}</small>
                <span className={styles.dot} />
              </span>
              <span>{name}</span>
              <strong>{format(w.id, fact?.value)}</strong>
              {fact ? (
                <>
                  <span className={changeColor(fact)}>{delta(fact)}</span>
                  <Plot fact={fact} mini bar={w.chart === "bar"} />
                  <small>
                    {s?.error ? "이전 자료 · " : s && stale(s) ? "지연 · " : ""}
                    {range(fact.end, period)}
                  </small>
                </>
              ) : (
                <small>{s?.error ?? "첫 수집을 기다리고 있어요."}</small>
              )}
            </PillButton>
          );
        })}
      </div>
      {!widgets.length && (
        <p>지표 편집에서 화면에 표시할 지표를 추가해 주세요.</p>
      )}
      <div className={styles.mainGrid}>
        <section
          ref={chart}
          tabIndex={-1}
          className={styles.box}
          data-metric={current?.id}
        >
          {fixed && (
            <div className={styles.row}>
              <small>알림 시점의 지표</small>
              <PillButton onClick={() => pin(undefined)}>
                현재 지표로
              </PillButton>
            </div>
          )}
          {current ? (
            <Detail fact={current} bar={!fixed && widget?.chart === "bar"} />
          ) : (
            <div className={styles.empty}>
              <h2>아직 표시할 추세가 없어요</h2>
              <p>
                {board.visitor
                  ? "다른 지표나 기간을 선택해 주세요."
                  : board.google
                    ? "연결 상태를 확인하고 ‘지금 수집’을 눌러 주세요."
                    : "Google 연결을 확인하거나 로컬에서 자료를 동기화해 주세요."}
              </p>
            </div>
          )}
        </section>
        <section className={styles.brief}>
          <div className={styles.row}>
            <h2>지표 변동 알림</h2>
            {report && (
              <select
                aria-label="알림 날짜"
                value={report.day}
                onChange={(e) => {
                  setDay(e.target.value);
                  pin(undefined);
                }}
              >
                {board.reports.map((r) => (
                  <option key={r.day}>{r.day}</option>
                ))}
              </select>
            )}
          </div>
          {report ? (
            <>
              <small>{stamp(report.time)} · 최근 7일과 직전 7일 비교</small>
              {alerts.length === 0 && <p>표시할 알림이 없어요.</p>}
              {alerts.map((fact) => (
                <article key={fact.id} data-metric={fact.id}>
                  <small>
                    {sources[metrics[fact.id][0]]} · {range(fact.end, 7)}
                  </small>
                  <h3>
                    {metrics[fact.id][1]}　
                    <span className={changeColor(fact)}>{delta(fact)}</span>
                  </h3>
                  <p>
                    <span className={styles.comparison}>
                      {format(fact.id, fact.previous)}
                    </span>{" "}
                    →{" "}
                    <span className={styles.value}>
                      {format(fact.id, fact.value)}
                    </span>
                  </p>
                  <PillButton onClick={() => show(fact)}>
                    해당 기간 보기
                  </PillButton>
                </article>
              ))}
            </>
          ) : (
            <p>
              두 주의 자료가 쌓이면 설정한 변동 기준을 넘은 지표를 표시해요.
            </p>
          )}
        </section>
      </div>
      <Explorer
        key={tab + sourceIds.map((id) => board.snapshots[id]?.checked).join()}
        board={board}
        initial={
          tab === "POKIT" ? "app" : tab === "POKIT Story" ? "web" : "search"
        }
      />
      <div className={styles.heading}>
        <h2>출처별 상세</h2>
        <small>각 출처의 마지막 집계일부터 7일간 상위 10개</small>
      </div>
      <div className={styles.status}>
        {sourceIds.filter(includes).map((id) => {
          const s = board.snapshots[id];
          const note =
            s?.error ??
            s?.warning ??
            (s && stale(s) ? "최근 집계 지연" : undefined);
          return (
            <section key={id} className={styles.box}>
              <small>
                {id === "search"
                  ? "Search Console · 확정"
                  : "GA4 · 최근 수치 잠정"}
              </small>
              <h3>{sources[id]}</h3>
              {note && <p className={styles.down}>{note}</p>}
              <p>
                {s?.end
                  ? (s.error ? "이전 자료 · " : "") + range(s.end, 7)
                  : "수집 대기"}
              </p>
              <small>
                최근 성공　{stamp(s?.success)} {s?.zone && " · " + s.zone}
              </small>
              {s?.ranks.map((rank) => (
                <Ranking key={rank.title} rank={rank} />
              ))}
            </section>
          );
        })}
      </div>
      <footer className={styles.footer}>
        {!board.visitor && (
          <small>
            Google 계정 {board.google ? "설정됨" : "연결 필요"}　·　예약 실행{" "}
            {board.scheduled ? "설정됨" : "연결 필요"}
          </small>
        )}
        <p>
          빈 날짜는 0으로 채우지 않아요. 지연되거나 누락된 기간은 알림에서
          제외해요.
        </p>
      </footer>
    </>
  );
}
