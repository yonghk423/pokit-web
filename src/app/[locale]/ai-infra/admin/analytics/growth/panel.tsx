"use client";
import { Technical } from "./technical";
import { AreaChart, Area, ResponsiveContainer } from "recharts";

import { Activity, useEffect, useState, useRef } from "react";
import { PillButton, PillLink } from "@/components/pill-button";
import { shift } from "@/lib/analytics/model";
import {
  dayRange,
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
    string,
    number | null | undefined,
    number | null | undefined,
    string,
  ][] = [
    ["클릭", prev?.clicks, now?.clicks, ""],
    ["노출", prev?.impressions, now?.impressions, ""],
    ["클릭률", percent(prev), percent(now), "%"],
    ["평균 순위 ↓", prev?.position, now?.position, "위"],
  ];
  return (
    <div className={s.metrics}>
      {fields.map(([label, a, b, unit]) => {
        const diff = a == null || b == null ? null : b - a;
        return (
          <div key={label}>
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
                    (unit === "위" ? -diff : diff) < 0 ? s.red : s.green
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
export default function GrowthPanel({
  admin,
  active,
}: {
  admin: boolean;
  active: boolean;
}) {
  const [data, set] = useState<Growth>(),
    [error, fail] = useState(false),
    [retry, again] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/analytics/growth", { signal: controller.signal })
      .then((r) => r.json())
      .then((d) => {
        if (!d?.work?.length || !Object.keys(d.site ?? {}).length)
          throw Error();
        set(d);
      })
      .catch(() => {
        if (!controller.signal.aborted) fail(true);
      });
    return () => controller.abort();
  }, [retry]);
  if (!data)
    return (
      <p role="status">
        {error ? (
          <PillButton
            onClick={() => {
              fail(false);
              again(retry + 1);
            }}
          >
            SEO · GEO 다시 불러오기
          </PillButton>
        ) : (
          "SEO · GEO 기록을 불러오는 중이에요."
        )}
      </p>
    );
  return (
    <Activity mode={active ? "visible" : "hidden"}>
      <Panel data={data} admin={admin} />
    </Activity>
  );
}
function Panel({ data, admin }: { data: Growth; admin: boolean }) {
  const { work, site } = data,
    last = work.at(-1)!,
    end = Object.keys(site).sort().at(-1)!;
  const first = Object.keys(site).sort()[0];
  const start = first < work[0].date ? first : work[0].date,
    finish = end > last.date ? end : last.date;
  const calendar = dayRange(start, finish);
  const [period, setPeriod] = useState(28);
  const [month, zoom] = useState("recent");
  const comparison = useRef<HTMLElement>(null);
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
  const w = work.find((v) => v.date === date)!,
    record = data.seo.find((v) => v.date === date);
  const recentWork = work.filter((v) => inView(v.date)).reverse();
  const current = {
    before: span(site, baseline === "first" ? first : shift(end, -55), 28),
    after: span(site, shift(end, -27), 28),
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
        v.published &&
        compare(scope === "app" ? data.app : site, v.date, days).complete,
    );
  function openComparison(day: string) {
    select(day);
    comparison.current?.focus({ preventScroll: true });
    comparison.current?.scrollIntoView({ block: "start" });
  }
  function selectLast() {
    pick(last.date);
    change("site");
  }
  const health = data.health;
  const audits = ["geo", "extra", "seo"]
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
        <div className={s.period}>
          {[7, 28].map((n) => (
            <PillButton
              key={n}
              aria-pressed={period === n}
              onClick={() => {
                setPeriod(n);
                zoom("recent");
                selectLast();
              }}
            >
              최근 {n}일
            </PillButton>
          ))}
        </div>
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
          const color = geo
            ? "var(--color-library-navy)"
            : "var(--color-library-focus)";
          return (
            <PillButton
              key={k}
              className={s.kpi}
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
                    <b className={diff < 0 ? s.red : s.green}>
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
      {(!data.searchLive || !data.blogLive) && (
        <p role="status">
          {!data.searchLive && "Search Console "}
          {!data.blogLive && "블로그 "}연결이 지연돼 보관 기록을 표시해요.
        </p>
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
                        : !v.published
                          ? "미발행"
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
                      : !v.published
                        ? "미발행"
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
                  일일 리포트 집계에서 제외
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
                  <div key={k} className={s.probe}>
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
                추천 건수 / 확인한 답변 수 · 고정 6문항과 브랜드 질문이 포함된
                별도 7문항은 따로 집계해요.
              </small>
              {[w.fixed, w.extra, w.checks].map((rows, i) =>
                rows.length ? (
                  <details key={i} open={i === 0}>
                    <summary>
                      {["고정 질문", "별도 질문", "기타 관찰"][i]}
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
              {!w.fixed.length && !w.extra.length && (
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
          {work[0].date} ~ {last.date} · 공개 리포트{" "}
          {work.filter((v) => v.published).length}편 · 가이드 신규{" "}
          {work.reduce((a, v) => a + (v.created ?? 0), 0)}편 · 보강{" "}
          {work.reduce((a, v) => a + (v.updated ?? 0), 0)}회
        </p>
        <div className={s.readout}>
          차트 선택 기간 {visible[0]} ~ {visible.at(-1)} · 검색 클릭{" "}
          {fmt(total.value?.clicks)}회 · 노출 {fmt(total.value?.impressions)}회
          · 클릭률 {fmt(percent(total.value))}% · 평균 순위{" "}
          {fmt(total.value?.position)}위
        </div>
        <div className={s.row}>
          <h3>Google 검색 · 사이트 전체</h3>
          <select
            aria-label="비교 기준"
            value={baseline}
            onChange={(e) => baselineChange(e.target.value)}
          >
            <option value="first">첫 28일과 비교</option>
            <option value="previous">직전 28일과 비교</option>
          </select>
        </div>
        <small>
          {baseline === "first" ? first : shift(end, -55)} ~{" "}
          {baseline === "first" ? shift(first, 27) : shift(end, -28)} →{" "}
          {shift(end, -27)} ~ {end} · 태평양 시간
        </small>
        {current.before.count === 28 && current.after.count === 28 ? (
          <Metrics now={current.after.value} prev={current.before.value} />
        ) : (
          <p>28일 비교 데이터 수집 중</p>
        )}

        {health && (
          <>
            <h3>Google 자연 검색에서 앱스토어까지</h3>
            <p>
              {shift(health.end, -27)} ~ {health.end} · 방문{" "}
              {health.visits == null ? "미측정" : fmt(health.visits) + "세션"} ·
              App Store 이동{" "}
              {health.store == null ? "미측정" : fmt(health.store) + "세션"}
            </p>
            <small>
              GA4 웹 세션 기준이에요. 스토어 이동은 앱 설치를 뜻하지 않아요.
            </small>
          </>
        )}
        <Technical health={health} admin={admin} />
      </section>
      <p>
        출처 · Google Search Console, GA4, Sanity, 공개 블로그, Git 변경 이력
      </p>
    </section>
  );
}
