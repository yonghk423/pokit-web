"use client";
import { useState, useRef, useEffect } from "react";
import { PillButton } from "@/components/pill-button";
import {
  sources,
  sourceIds,
  type Board,
  type Source,
} from "@/lib/analytics/model";
import {
  maxExploreDays,
  views,
  type Exploration,
  type Plan,
  type View,
} from "@/lib/analytics/explore";
import { Time } from "./time";
import { country, short, Space } from "./space";
import { useReportPage } from "../use-report-page";
import styles from "../analytics.module.css";
import css from "./explore.module.css";

const sourceMetric = {
  app: "appActive",
  web: "webActive",
  search: "clicks",
} as const;

function preview(board: Board, source: Source): Exploration | undefined {
  const s = board.snapshots[source],
    history = s?.data[sourceMetric[source]]?.points;
  if (!history || history.length < 2 || !s?.end) return;
  // The snapshot also serves the longer dashboard presets. Explorer needs two equal windows.
  const days = Math.min(maxExploreDays, Math.floor(history.length / 2));
  const points = history.slice(-2 * days);
  return {
    source,
    days,
    view: "trend",
    zone: s.zone || "",
    start: points[days].date,
    end: s.end,
    points,
    pages: [],
    countries: [],
    flows: [],
    terms: [],
    warning: !!s.warning || !!s.error,
  };
}
type Data = Exploration & { notice?: string; loaded?: boolean };
export default function Explorer({
  board,
  initial,
}: {
  board: Board;
  initial: Source;
}) {
  const [data, set] = useState<Data | undefined>(
    () =>
      preview(board, initial) ??
      sourceIds.map((id) => preview(board, id)).find(Boolean),
  );
  const [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [query, type] = useState(""),
    [focus, choose] = useState(""),
    [active, pick] = useState(0);
  const [history, remember] = useState<Data[]>([]);
  const ctrl = useRef<AbortController | null>(null);
  useEffect(() => () => ctrl.current?.abort(), []);
  const { source = initial, days = 28, view = "trend" } = data ?? {};
  const temporal = view === "trend" || view === "calendar";
  const search = source === "search";
  const unit = search ? "클릭" : "활성 사용자";
  const rows = data
    ? view === "map"
      ? data.countries
      : view === "network"
        ? data.terms
        : view === "flow"
          ? data.flows
          : data.pages
    : [];
  const measure =
    view === "network"
      ? "노출"
      : search
        ? "클릭"
        : view === "flow"
          ? source === "app"
            ? "조회"
            : "세션"
          : view === "map"
            ? "명"
            : "조회";
  const label = (name: string) =>
    view === "map" ? country(name) : short(name);
  function display(next: Data) {
    set(next);
    choose("");
    pick(0);
    fail("");
  }
  async function load(
    change: Partial<Plan> = {},
    until?: string,
    question?: string,
  ) {
    ctrl.current?.abort();
    const current = new AbortController();
    ctrl.current = current;
    wait(true);
    fail("");
    try {
      const res = await fetch("/api/analytics/explore", {
        method: "POST",
        credentials: board.visitor ? "omit" : "same-origin",
        headers: { "Content-Type": "application/json" },
        redirect: "error",
        cache: "no-store",
        signal: current.signal,
        body: JSON.stringify({
          source,
          view,
          days,
          ...change,
          until,
          question,
        }),
      });
      if (res.status === 401) {
        window.location.reload();
        return;
      }
      const result = await res.json();
      if (!res.ok)
        throw new Error(result.error || "잠시 후 다시 시도해 주세요.");
      if (current.signal.aborted) return;
      remember((h) =>
        until && data
          ? change.days !== undefined
            ? [...h.slice(-5), data]
            : h
          : [],
      );
      result.loaded = true;
      if (question) result.notice = "키워드로 차트를 선택했어요.";
      display(result);
    } catch (err) {
      if (!current.signal.aborted)
        fail(err instanceof Error ? err.message : "연결을 확인해 주세요.");
    } finally {
      if (!current.signal.aborted) wait(false);
    }
  }
  function zoom(a: string, b: string) {
    void load(
      {
        days: 1 + Math.round((Date.parse(b) - Date.parse(a)) / 86400000),
        view: a === b ? "flow" : "trend",
      },
      b,
    );
  }
  function switchView(next: View) {
    if (
      data &&
      (next === "calendar" ||
        next === "trend" ||
        (data.loaded && (next !== "network" || search)))
    )
      display({ ...data, view: next });
    else
      void load(
        { view: next, source: next === "network" ? "search" : source },
        data && next !== "network" ? data.end : undefined,
      );
  }
  const caption = temporal
    ? unit
    : view === "tree"
      ? (source === "app" ? "화면" : "페이지") +
        "별 " +
        measure +
        " · 상위 항목 내 비중"
      : view === "flow"
        ? search
          ? "검색어 → 도착 페이지 · 클릭"
          : source === "app"
            ? "유입 채널 → 화면 · 조회"
            : "유입 채널 → 첫 페이지 · 세션"
        : view === "map"
          ? "국가별 " + unit + " · 색이 진할수록 집계 규모가 커요"
          : "검색어와 노출 페이지 · 같은 페이지로 연결된 검색어";
  const entry = rows[active];
  const byDay = temporal && data ? data.points.slice(days).reverse() : [];
  const page = useReportPage(
    temporal ? "일별 " + unit : "상세 순위",
    temporal ? byDay.length : rows.length,
    temporal ? 7 : 5,
    temporal ? byDay.findIndex((p) => p.date === focus) : active,
    [source, view, days, data?.end].join("-"),
  );
  return (
    <section className={css.lab} aria-busy={busy}>
      <div className={styles.heading}>
        <h2>데이터 탐색</h2>
        <small>최근 {maxExploreDays}일까지 · 출처별 현지 시간</small>
      </div>
      <div className={styles.box}>
        <form
          className={css.ask}
          onSubmit={(e) => {
            e.preventDefault();
            if (query.trim()) void load({}, undefined, query.trim());
          }}
        >
          <input
            type="search"
            maxLength={200}
            aria-label="탐색 키워드"
            placeholder="예시 · 최근 3개월 검색 유입 콘텐츠별"
            value={query}
            onChange={(e) => type(e.target.value)}
          />
          <PillButton
            type="submit"
            disabled={busy || !query.trim()}
            className={styles.primary}
          >
            키워드로 탐색
          </PillButton>
        </form>
        <small>키워드로 출처와 차트를 선택해요. 한 달은 30일로 계산해요.</small>
        <div className={css.control}>
          <select
            value={source}
            aria-label="탐색 출처"
            disabled={busy}
            onChange={(e) =>
              load({
                source: e.target.value as Source,
                view: view === "network" ? "trend" : view,
              })
            }
          >
            {sourceIds.map((id) => (
              <option key={id} value={id}>
                {sources[id]}
              </option>
            ))}
          </select>
          {[7, 28, maxExploreDays].map((n) => (
            <PillButton
              key={n}
              disabled={busy}
              aria-pressed={
                days === n && data?.end === board.snapshots[source]?.end
              }
              onClick={() => load({ days: n })}
            >
              {n}일
            </PillButton>
          ))}
          {history.length > 0 && (
            <PillButton
              disabled={busy}
              onClick={() => {
                display(history.at(-1)!);
                remember(history.slice(0, -1));
              }}
            >
              이전 범위
            </PillButton>
          )}
        </div>
        <div className={css.tabs}>
          {(Object.keys(views) as View[]).map((k) => (
            <PillButton
              disabled={busy}
              key={k}
              aria-pressed={view === k}
              onClick={() => switchView(k)}
            >
              {views[k]}
            </PillButton>
          ))}
        </div>
        {busy && <p role="status">선택한 범위의 자료를 확인하고 있어요…</p>}
        {error && (
          <p role="alert">
            {error} {data && "이전 차트를 유지했어요."}
          </p>
        )}
        {data ? (
          <>
            <div className={css.control}>
              <div className="flex-1 min-w-40">
                <h3>{caption}</h3>
                <small>
                  {sources[source]}　{data.start} – {data.end} · {data.zone}
                </small>
              </div>
            </div>
            {data.notice && <small>{data.notice}</small>}
            {data.warning && (
              <p>일부 항목은 누락되거나 Google 집계 제한이 적용됐어요.</p>
            )}
            <div className={css.grid} data-metric={sourceMetric[source]}>
              <div className={css.plot}>
                {temporal ? (
                  <Time data={data} focus={focus} choose={choose} zoom={zoom} />
                ) : (
                  <>
                    <Space
                      rows={rows}
                      view={view}
                      active={active}
                      pick={pick}
                    />
                    {entry && (
                      <p className={css.note}>
                        {label(entry.from)}{" "}
                        {entry.to && " → " + short(entry.to)}　
                        <strong>
                          {entry.value.toLocaleString()} {measure}
                        </strong>
                      </p>
                    )}
                    <small>
                      {view === "map"
                        ? "지도는 Natural Earth 기준이에요. 작은 국가와 지역 미상은 목록에서 확인하세요."
                        : view === "network"
                          ? "청록색은 검색어, 붉은색은 페이지예요. 선은 함께 노출된 조합을 뜻해요."
                          : "Google에서 제공한 상위 항목만 표시해요."}
                    </small>
                  </>
                )}
              </div>
              <div className={css.results}>
                <div className={css.list} data-temporal={temporal}>
                  <h4>{temporal ? "일별 " + unit : "상세 순위"}</h4>
                  {temporal
                    ? byDay.slice(page.start, page.end).map((p) => (
                        <PillButton
                          key={p.date}
                          aria-pressed={focus === p.date}
                          leadingIcon={false}
                          onClick={() => choose(p.date)}
                        >
                          {p.date.slice(5)}
                          <strong>{p.value?.toLocaleString() ?? "—"}</strong>
                        </PillButton>
                      ))
                    : rows.slice(page.start, page.end).map((r, i) => (
                        <PillButton
                          key={page.start + i}
                          aria-pressed={page.start + i === active}
                          leadingIcon={false}
                          onClick={() => pick(page.start + i)}
                        >
                          <span>
                            {label(r.from)}
                            {r.to && " → " + short(r.to)}
                          </span>
                          <strong>{r.value.toLocaleString()}</strong>
                        </PillButton>
                      ))}
                </div>
                {page.controls}
              </div>
            </div>
            {data.days === 1 && !temporal && (
              <p>
                이날의 실제 유입 집계예요. 특정 경로가 변화의 원인인지는 추가
                확인이 필요해요.
              </p>
            )}
          </>
        ) : (
          !busy && <p>출처와 기간을 선택해 탐색을 시작하세요.</p>
        )}
      </div>
    </section>
  );
}
