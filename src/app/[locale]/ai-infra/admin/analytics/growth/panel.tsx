"use client";
import { Technical } from "./technical";
import { AreaChart, Area, ResponsiveContainer } from "recharts";

import {
  Activity,
  useEffect,
  useState,
  useRef,
  useImperativeHandle,
  type Ref,
} from "react";
import { PillButton, PillLink } from "@/components/pill-button";
import { DailyWorkflow } from "./workflow";
import { TrafficPanel } from "./traffic";
import {
  shift,
  type Snapshot,
  type TrafficPeriod,
} from "@/lib/analytics/model";
import {
  dayRange,
  recorded,
  recommendationWindow,
  span,
  compare,
  engines,
  engineNames,
  percent,
  performance,
  performanceLabels,
  type PerformanceKey,
  type Count,
  type Growth,
} from "@/lib/analytics/growth/model";
import { Timeline } from "./timeline";
import s from "./panel.module.css";
const fmt = (n: number | null | undefined) =>
  n == null ? "—" : n.toLocaleString("ko-KR", { maximumFractionDigits: 2 });
function Metrics({ prev, now }: { prev: Count | null; now: Count | null }) {
  const fields: [
    "clicks" | "impressions" | "ctr" | "position",
    string,
    number | null | undefined,
    number | null | undefined,
    string,
  ][] = [
    ["clicks", "클릭", prev?.clicks, now?.clicks, ""],
    ["impressions", "노출", prev?.impressions, now?.impressions, ""],
    ["ctr", "클릭률", percent(prev), percent(now), "%"],
    ["position", "평균 순위 ↓", prev?.position, now?.position, "위"],
  ];
  return (
    <div className={s.metrics}>
      {fields.map(([id, label, a, b, unit]) => {
        const diff = a == null || b == null ? null : b - a;
        return (
          <div key={id} data-metric={id}>
            <small>{label}</small>
            <strong>
              {fmt(b)}
              {b != null && unit}
            </strong>
            <small>
              이전 {fmt(a)}
              {a != null && unit}　
              {diff != null && (
                <b
                  className={
                    diff === 0
                      ? undefined
                      : (id === "position" ? -diff : diff) < 0
                        ? s.red
                        : s.green
                  }
                >
                  {diff > 0 ? "+" : ""}
                  {fmt(diff)}
                  {unit === "%" ? "%p" : unit}
                </b>
              )}
            </small>
          </div>
        );
      })}
    </div>
  );
}
type ComparisonControl = {
  showDay: (date: string, guide?: string, showGemini?: boolean) => void;
};
export default function GrowthPanel({
  admin,
  active,
  web,
  loading,
  reload,
}: {
  web?: Snapshot;
  loading: boolean;
  reload: () => void;
  admin: boolean;
  active: boolean;
}) {
  const [period, setPeriod] = useState<TrafficPeriod>(180);
  const [data, set] = useState<Growth>(),
    [error, fail] = useState(false),
    [retry, again] = useState(0),
    [refreshing, setRefreshing] = useState(false);
  const control = useRef<ComparisonControl>(null);
  function refresh() {
    fail(false);
    setRefreshing(true);
    again((n) => n + 1);
  }
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/analytics/growth", { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((d) => {
        if (!d?.work?.length || !Object.keys(d.site ?? {}).length)
          throw Error();
        if (!controller.signal.aborted) set(d);
      })
      .catch(() => {
        if (!controller.signal.aborted) fail(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setRefreshing(false);
      });
    return () => controller.abort();
  }, [retry]);
  // Keep an open dashboard current while morning tasks are still running.
  useEffect(() => {
    if (!active || !data || refreshing || error) return;
    const running = Object.values(data.work.at(-1)?.executions ?? {}).some(
      (run) => run.state === "running",
    );
    const update = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const timer = window.setInterval(update, running ? 60_000 : 900_000);
    return () => window.clearInterval(timer);
  }, [data, active, refreshing, error]);
  return (
    <Activity mode={active ? "visible" : "hidden"}>
      <DailyWorkflow
        data={data}
        onCompare={(...args) => control.current?.showDay(...args)}
        busy={refreshing}
        error={error}
        refresh={refresh}
      />
      <TrafficPanel
        growth={data}
        web={web}
        period={period}
        change={setPeriod}
        loading={loading}
        reload={reload}
      />
      {data && (
        <Panel
          ref={control}
          key={period}
          data={data}
          admin={admin}
          period={period}
        />
      )}
    </Activity>
  );
}
function Panel({
  ref,
  data,
  admin,
  period,
}: {
  ref: Ref<ComparisonControl>;
  data: Growth;
  admin: boolean;
  period: TrafficPeriod;
}) {
  const { work, site } = data,
    last = work.at(-1)!,
    end = Object.keys(site).sort().at(-1)!;
  const first = Object.keys(site).sort()[0];
  const start = first < work[0].date ? first : work[0].date,
    finish = end > last.date ? end : last.date;
  const calendar = dayRange(start, finish);
  const [month, zoom] = useState("recent");
  const comparison = useRef<HTMLElement>(null);
  const geminiDetails = useRef<HTMLDetailsElement>(null);
  // Keep the latest work visible while Search Console is still finalizing dates.
  const recent = shift(end < last.date ? end : last.date, 1 - period);
  const inView = (d: string) =>
    month === "recent" ? d >= recent : d.startsWith(month);

  const visible = calendar.filter(inView);
  const total = span(site, visible[0], visible.length);
  const [baseline, baselineChange] = useState("previous");
  const [date, pick] = useState(last.date),
    [days, windowSize] = useState(7),
    [scope, change] = useState("site"),
    [metric, measure] = useState<PerformanceKey>("impressions");
  function select(day: string) {
    if (!inView(day)) zoom(day.slice(0, 7));
    pick(day);
    if (scope !== "app") change("site");
  }
  const w = work.find((v) => v.date === date) ?? last,
    record = data.seo.find((v) => v.date === date);
  const recentWork = work.filter((v) => inView(v.date)).reverse();
  const current = {
    before: span(
      site,
      baseline === "first" ? first : shift(end, 1 - 2 * period),
      period,
    ),
    after: span(site, shift(end, 1 - period), period),
  };
  const series =
    scope === "site"
      ? site
      : scope === "app"
        ? data.app
        : (data.guides[scope] ?? {});
  const result = compare(series, date, days);
  const ready = work
    .slice()
    .reverse()
    .find(
      (v) =>
        recorded(v) &&
        compare(scope === "app" ? data.app : site, v.date, days).complete,
    );
  function openComparison(day: string) {
    select(day);
    comparison.current?.focus({ preventScroll: true });
    comparison.current?.scrollIntoView({ block: "start" });
  }
  useImperativeHandle(ref, () => ({
    showDay(day, guide, showGemini) {
      change(guide ?? "site");
      if (!showGemini) return openComparison(day);
      select(day);
      // Wait for the selected day's question list to mount.
      requestAnimationFrame(() => {
        const details = geminiDetails.current;
        if (!details) return;
        details.open = true;
        details.focus({ preventScroll: true });
        details.scrollIntoView({ block: "start" });
      });
    },
  }));
  const health = data.health;
  const audits = ["geo", "extra", "gemini", "seo"]
    .flatMap((job) => data.audits?.["audit-" + job + ":" + date]?.facts ?? [])
    .filter((f) => !f.includes("관찰 지시"));
  return (
    <section className={s.panel}>
      <div className={s.topline}>
        <div>
          <h2>검색 유입과 Daylight 추천</h2>
          <small>
            Google 검색 {end} 기준 · 추천 관찰 {last.date} 기준
          </small>
        </div>
        <small>최근 {period}일</small>
      </div>
      <div className={s.kpis}>
        {(Object.keys(performanceLabels) as PerformanceKey[]).map((k) => {
          const geo = k === "google" || k === "chat";
          const { now, before, diff, series } = performance(
            data,
            k,
            geo ? last.date : end,
            period,
          );
          const color = "var(--current)";
          return (
            <PillButton
              key={k}
              className={s.kpi}
              data-metric={k}
              aria-label={performanceLabels[k] + " 추이"}
              aria-pressed={k === metric}
              leadingIcon={false}
              onClick={() => measure(k)}
            >
              <span className={s.kpiLabel}>
                {performanceLabels[k]}
                <i style={{ background: color }} />
              </span>
              <strong>
                {fmt(now.value)}
                {now.value !== null && (geo ? "%" : "회")}
              </strong>
              <span className={s.change}>
                {diff !== null ? (
                  <>
                    <b
                      className={
                        diff === 0 ? undefined : diff < 0 ? s.red : s.green
                      }
                    >
                      {diff > 0 ? "+" : ""}
                      {fmt(diff)}
                      {geo ? "%p" : "%"}
                    </b>{" "}
                    직전 대비
                  </>
                ) : now.complete && before.complete && before.value === 0 ? (
                  "직전 0회"
                ) : geo ? (
                  "응답 일부 미측정"
                ) : (
                  "비교 자료 부족"
                )}
              </span>
              <div className={s.spark} aria-hidden="true">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={series}
                    margin={{ top: 5, left: 4, right: 4, bottom: 4 }}
                  >
                    <Area
                      dataKey="value"
                      type="monotone"
                      stroke={color}
                      strokeWidth={2}
                      fill={color}
                      fillOpacity={0.1}
                      dot={{ r: 1.7, fill: color }}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <small>{now.caption}</small>
            </PillButton>
          );
        })}
      </div>
      <small>
        검색은 태평양 시간, 추천은 한국 시간 기준이에요. 추천율은 매일 같은
        6가지 질문에 대한 유효 응답 중 Daylight가 추천된 비율이에요.
      </small>
      {!data.searchLive && (
        <p role="status">Search Console 연결이 지연돼 보관 기록을 표시해요.</p>
      )}
      <div className={s.layout}>
        <div className={s.chart}>
          <div className={s.topline}>
            <h3>{performanceLabels[metric]} 추이</h3>
            <select
              aria-label="차트 기간"
              value={month}
              onChange={(e) => {
                const m = e.target.value;
                zoom(m);
                const row = work.findLast((v) =>
                  m === "recent" ? v.date >= recent : v.date.startsWith(m),
                );
                if (row) {
                  pick(row.date);
                  change("site");
                }
              }}
            >
              <option value="recent">최근 {period}일과 집계 대기일</option>
              <option value="">전체 기간</option>
              {[...new Set(calendar.map((d) => d.slice(0, 7)))]
                .reverse()
                .map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
            </select>
          </div>
          <small>
            {visible[0]} ~ {visible.at(-1)} · 검색 집계 {total.count}일 · 작업
            기록 {recentWork.length}일
          </small>
          <Timeline
            days={visible}
            data={data}
            date={date}
            metric={metric}
            select={select}
          />
        </div>
        <div className={s.log}>
          <h3>개선 기록</h3>
          <small>날짜를 누르면 작업 내용과 전후 성과로 이동해요.</small>
          <div className={s.list}>
            {recentWork.map((v) => {
              const counts = compare(site, v.date, days);
              return (
                <PillButton
                  key={v.date}
                  aria-pressed={date === v.date}
                  leadingIcon={false}
                  onClick={() => openComparison(v.date)}
                >
                  <span>
                    {v.date}　
                    <b>
                      {v.historical
                        ? "사이트 개선"
                        : !recorded(v)
                          ? "점검 기록"
                          : v.created
                            ? "신규 " + v.created + "편"
                            : v.updated
                              ? "보강 " + v.updated + "편"
                              : "점검"}
                    </b>
                  </span>
                  <strong>{v.title}</strong>
                  <small>
                    {counts.complete
                      ? "전후 " +
                        days +
                        "일 · 사이트 클릭 " +
                        fmt(counts.before.value?.clicks) +
                        " → " +
                        fmt(counts.after.value?.clicks) +
                        "회"
                      : counts.before.count < days
                        ? "비교 자료 부족"
                        : "이후 " + counts.after.count + "/" + days + "일 집계"}
                  </small>
                </PillButton>
              );
            })}
            {!recentWork.length && <p>이 기간에 기록된 작업이 없어요.</p>}
          </div>
        </div>
      </div>
      {inView(date) && (
        <section
          className={s.block}
          ref={comparison}
          tabIndex={-1}
          aria-label="개선 전후 비교"
        >
          <h2>개선 전후 비교</h2>
          <div className={s.row}>
            <select
              id="work-day"
              aria-label="작업일"
              value={date}
              onChange={(e) => select(e.target.value)}
            >
              {work
                .slice()
                .reverse()
                .map((v) => (
                  <option key={v.date} value={v.date}>
                    {v.date} ·{" "}
                    {v.historical
                      ? v.title
                      : !recorded(v)
                        ? "점검 기록"
                        : v.created
                          ? "신규 " + v.created
                          : "보강·점검"}
                  </option>
                ))}
            </select>
            {ready && (
              <PillButton onClick={() => select(ready.date)}>
                전후 {days}일 집계가 끝난 최근 작업
              </PillButton>
            )}
          </div>
          <div className={s.detail}>
            <div>
              <small>
                {w.historical ? "사이트 개선 기록" : "SEO·GEO 작업 기록"} ·{" "}
                {date} 한국 시간
              </small>
              {w.runs?.length ? (
                <p>작업별 최종 기록　{w.runs.join(" · ")}</p>
              ) : null}
              <h3>{w.title}</h3>
              <p>{w.summary}</p>
              {audits.length > 0 && (
                <details>
                  <summary>작업 검증 기록</summary>
                  {audits.map((f, i) => (
                    <p key={i}>{f}</p>
                  ))}
                </details>
              )}
              {w.milestone && !w.historical && <p>{w.milestone.summary}</p>}
              {w.historical && (
                <small>
                  출처 ·{" "}
                  {w.milestone?.slug ? "공개 기술 블로그" : "Git 변경 이력"} ·
                  GEO 작업일 집계에서 제외
                </small>
              )}
              <div className={s.links}>
                {w.milestone?.slug && (
                  <PillLink
                    href={
                      "https://www.yong-hee.com/studies/" + w.milestone.slug
                    }
                    target="_blank"
                    rel="noopener"
                  >
                    개선 사례 ↗
                  </PillLink>
                )}
                {w.published && (
                  <PillLink
                    href={
                      "https://www.yong-hee.com/studies/pokitstory-geo-daily-report-" +
                      date
                    }
                    target="_blank"
                    rel="noopener"
                  >
                    블로그 원문 ↗
                  </PillLink>
                )}
                {w.guides.map((slug, i) => (
                  <PillLink
                    key={slug}
                    href={"/ko/articles/" + slug}
                    target="_blank"
                    rel="noopener"
                  >
                    가이드 {i + 1} ↗
                  </PillLink>
                ))}
              </div>
            </div>
            <div>
              <div className={s.links}>
                <select
                  aria-label="분석 대상"
                  value={scope}
                  onChange={(e) => change(e.target.value)}
                >
                  <option value="site">사이트 전체</option>
                  <option value="app">앱 소개</option>
                  {w.guides.map((slug, i) => (
                    <option value={slug} key={slug}>
                      가이드 {i + 1} · 4개 언어
                    </option>
                  ))}
                </select>
                <select
                  aria-label="전후 비교 기간"
                  value={days}
                  onChange={(e) => windowSize(Number(e.target.value))}
                >
                  {[7, 28].map((n) => (
                    <option key={n} value={n}>
                      전후 {n}일
                    </option>
                  ))}
                </select>
              </div>
              <p>
                {shift(date, -days)} ~ {shift(date, -1)} → {shift(date, 1)} ~{" "}
                {shift(date, days)}
              </p>
              {result.complete ? (
                <Metrics prev={result.before.value} now={result.after.value} />
              ) : (
                <p>
                  {shift(date, -days) < first ? "이전 기록 부족" : "비교 대기"}{" "}
                  · 이전 {result.before.count}/{days}일, 이후{" "}
                  {result.after.count}/{days}일 확인
                </p>
              )}
              <small>
                작업 당일은 제외해요. 누락된 값은 0으로 채우지 않아요. 변화에는
                다른 작업과 외부 요인도 영향을 줄 수 있어요.
              </small>
            </div>
          </div>
          {w.historical ? (
            <p>이날은 AI 추천 관찰 기록이 없어 검색 실적만 표시해요.</p>
          ) : (
            <>
              <h3>Daylight 추천 비율 · 작업 전후 {days}일</h3>
              {engines.map((k) => {
                const a = recommendationWindow(
                    work,
                    k,
                    shift(date, -days),
                    days,
                  ),
                  b = recommendationWindow(work, k, shift(date, 1), days);
                const complete =
                  a.measured === a.expected && b.measured === b.expected;
                return (
                  <div key={k} className={s.probe} data-metric={k}>
                    <span>{engineNames[k]}</span>
                    {complete ? (
                      <b>
                        {a.yes}/{a.measured} ({fmt(a.rate)}%) → {b.yes}/
                        {b.measured} ({fmt(b.rate)}%)
                      </b>
                    ) : (
                      <small>
                        이전 {a.measured ? a.yes + "/" + a.measured : "미측정"}{" "}
                        → 이후{" "}
                        {b.measured ? b.yes + "/" + b.measured : "미측정"} ·
                        기간별 {a.expected}개 응답 중 일부 미측정
                      </small>
                    )}
                  </div>
                );
              })}
              <h3>질문별 추천 결과 · {date}</h3>
              <small>
                고정 6문항과 서비스별 별도 7문항을 따로 집계해요. 미측정은
                추천율에서 제외해요.
              </small>
              {[w.fixed, w.extra, w.checks].map((rows, i) =>
                rows.length ? (
                  <details key={i} open={i === 0}>
                    <summary>
                      {["고정 질문", "ChatGPT 별도 질문", "기타 관찰"][i]}
                    </summary>
                    {rows.map((r, j) => (
                      <div className={s.probe} key={j}>
                        <span>{r.question}</span>
                        {(["google", "chat"] as const).map((k) =>
                          i === 1 && k === "google" ? null : (
                            <b key={k} className={r[k] ? s.green : ""}>
                              {k === "chat" ? "ChatGPT" : "Google"}{" "}
                              {r[k] == null ? "미측정" : r[k] ? "추천" : "없음"}
                            </b>
                          ),
                        )}
                      </div>
                    ))}
                  </details>
                ) : null,
              )}
              {!!w.gemini?.length && (
                <details
                  key={w.date}
                  ref={geminiDetails}
                  tabIndex={-1}
                  open
                >
                  <summary>
                    Gemini 웹 검색 · {w.gemini.length}문항 · {w.date}
                  </summary>
                  {w.gemini.map((row) => (
                    <div className={s.probe} key={row.question}>
                      <span>{row.question}</span>
                      <b className={row.recommended ? s.green : undefined}>
                        {row.recommended == null
                          ? "미측정"
                          : row.recommended
                            ? "Daylight 추천"
                            : "미추천"}
                      </b>
                      <div className={s.citations}>
                        {row.citations.map((url) => (
                          <PillLink
                            key={url}
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            prefetch={false}
                          >
                            {url}
                          </PillLink>
                        ))}
                        {row.citationStatus !== "확인" && (
                          <small>
                            {row.reason ??
                              (row.citationStatus === "URL 미확인" &&
                              row.citations.length
                                ? "일부 URL 미확인"
                                : row.citationStatus)}
                          </small>
                        )}
                      </div>
                    </div>
                  ))}
                </details>
              )}
              {!w.fixed.length && !w.extra.length && !w.gemini?.length && (
                <p>이날은 고정 질문 비교 기록이 없어요.</p>
              )}
            </>
          )}
          {w.facts.length > 0 && (
            <details>
              <summary>기술 점검과 유입 기록</summary>
              {w.facts.map((f, i) => (
                <p key={i}>{f}</p>
              ))}
            </details>
          )}
          {record && (
            <details>
              <summary>아침 SEO 수집 기록 · {record.end}까지 28일</summary>
              <h3>사이트 전체</h3>
              <Metrics {...record.total} />
              <h3>앱 소개</h3>
              <Metrics {...record.app} />
            </details>
          )}
        </section>
      )}
      <section className={s.block}>
        <h2>누적 성과와 유입</h2>
        <p>
          {work[0].date} ~ {last.date} · GEO 작업 기록{" "}
          {work.filter(recorded).length}일 · 가이드 신규{" "}
          {work.reduce((a, v) => a + (v.created ?? 0), 0)}편 · 보강{" "}
          {work.reduce((a, v) => a + (v.updated ?? 0), 0)}회
        </p>
        <div className={s.readout}>
          차트 선택 기간 {visible[0]} ~ {visible.at(-1)} · 검색 클릭{" "}
          <span data-metric="clicks">{fmt(total.value?.clicks)}회</span> · 노출{" "}
          <span data-metric="impressions">
            {fmt(total.value?.impressions)}회
          </span>{" "}
          · 클릭률 <span data-metric="ctr">{fmt(percent(total.value))}%</span> ·
          평균 순위{" "}
          <span data-metric="position">{fmt(total.value?.position)}위</span>
        </div>
        <div className={s.row}>
          <h3>Google 검색 · 사이트 전체</h3>
          <select
            aria-label="비교 기준"
            value={baseline}
            onChange={(e) => baselineChange(e.target.value)}
          >
            <option value="first">첫 {period}일과 비교</option>
            <option value="previous">직전 {period}일과 비교</option>
          </select>
        </div>
        <small>
          {baseline === "first" ? first : shift(end, 1 - 2 * period)} ~{" "}
          {baseline === "first"
            ? shift(first, period - 1)
            : shift(end, -period)}{" "}
          → {shift(end, 1 - period)} ~ {end} · 태평양 시간
        </small>
        {current.before.count === period &&
        current.after.count === period &&
        (baseline !== "first" ||
          shift(first, period) <= shift(end, 1 - period)) ? (
          <Metrics now={current.after.value} prev={current.before.value} />
        ) : (
          <p>{period}일 비교 데이터 수집 중</p>
        )}

        <Technical health={health} admin={admin} />
      </section>
      <p>
        출처 · Google Search Console, GA4, Sanity, 공개 블로그, Git 변경 이력
      </p>
    </section>
  );
}
