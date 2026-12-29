"use client";
import { Strategy } from "./strategy";
import { useEffect, useState } from "react";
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
  sample,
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
export default function GrowthPanel() {
  const [data, set] = useState<Growth>(),
    [error, fail] = useState(false),
    [retry, again] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/analytics/growth", { signal: controller.signal })
      .then((r) => r.json())
      .then((d) => {
        if (!d?.work?.length) throw Error();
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
  return <Panel data={data} />;
}
function Panel({ data }: { data: Growth }) {
  const { work, site } = data,
    last = work.at(-1)!,
    end = Object.keys(site).sort().at(-1)!;
  const first = Object.keys(site).sort()[0];
  const start = first < work[0].date ? first : work[0].date,
    finish = end > last.date ? end : last.date;
  const calendar = dayRange(start, finish);
  const [month, zoom] = useState("");
  const visible = calendar.filter((d) => d.startsWith(month));
  const total = span(site, visible[0], visible.length);
  const [baseline, baselineChange] = useState("first");
  const [date, pick] = useState(last.date),
    [days, windowSize] = useState(7),
    [scope, change] = useState("site"),
    [metric, measure] = useState<"clicks" | "impressions">("impressions");
  useEffect(() => {
    function follow() {
      if (location.hash === "#growth") {
        document.getElementById("growth")?.scrollIntoView();
      }
    }
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);
  function select(day: string) {
    if (month && !day.startsWith(month)) zoom(day.slice(0, 7));
    pick(day);
    if (scope !== "app") change("site");
  }
  const w = work.find((v) => v.date === date)!,
    record = data.seo.find((v) => v.date === date);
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
  return (
    <section id="growth" className={s.panel}>
      <div className={s.row}>
        <div>
          <b className={s.green}>POKIT STORY　/　SEO + GEO</b>
          <h2>SEO·GEO 개선 이력과 검색 성과</h2>
        </div>
      </div>
      <p>
        {work[0].date} ~ {last.date}　일일 리포트{" "}
        {work.filter((v) => v.published).length}편 · 미발행{" "}
        {work.filter((v) => !v.published && !v.historical).length}일　/　가이드
        신규 {work.reduce((a, v) => a + (v.created ?? 0), 0)}편 · 보강{" "}
        {work.reduce((a, v) => a + (v.updated ?? 0), 0)}회
      </p>
      <Strategy data={data} select={select} />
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
      <div className={s.row}>
        <b>AI 답변 속 Daylight 추천 · {last.date}</b>
        {engines.map((k) => {
          const a = sample(last, k);
          return (
            <span key={k}>
              {engineNames[k]}　<b>{a.n ? a.yes + " / " + a.n : "미측정"}</b>
            </span>
          );
        })}
      </div>
      {(!data.searchLive || !data.blogLive) && (
        <p>
          {!data.searchLive && "Search Console "}
          {!data.blogLive && "블로그 "}연결 지연으로 보관 기록을 표시해요.
        </p>
      )}
      <div className={s.row}>
        <h3>검색 추이와 개선 작업</h3>
        <select
          aria-label="차트 기간"
          value={month}
          onChange={(e) => {
            const m = e.target.value;
            zoom(m);
            const row = work.findLast((v) => v.date.startsWith(m));
            if (row) {
              pick(row.date);
              change("site");
            }
          }}
        >
          <option value="">전체 기간</option>
          {[...new Set(calendar.map((d) => d.slice(0, 7)))].map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        <select
          aria-label="검색 지표"
          value={metric}
          onChange={(e) =>
            measure(e.target.value === "clicks" ? "clicks" : "impressions")
          }
        >
          <option value="impressions">사이트 노출</option>
          <option value="clicks">사이트 클릭</option>
        </select>
      </div>
      <p>
        {visible[0]} ~ {visible.at(-1)} · 검색 집계 {total.count}일 · 개선 기록{" "}
        {work.filter((w) => w.date.startsWith(month)).length}일
      </p>
      <div className={s.readout}>
        누적 클릭 <b>{fmt(total.value?.clicks)}</b>　노출{" "}
        <b>{fmt(total.value?.impressions)}</b>　클릭률{" "}
        <b>
          {fmt(percent(total.value))}
          {percent(total.value) != null ? "%" : ""}
        </b>
        　평균 순위 <b>{fmt(total.value?.position)}</b>
      </div>
      <Timeline
        days={visible}
        data={data}
        date={date}
        metric={metric}
        select={select}
      />
      {!date.startsWith(month) ? (
        <p>이 달은 별도의 개선 작업 기록이 없어 검색 실적만 표시해요.</p>
      ) : (
        <>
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
                최근 {days}일 비교 가능일
              </PillButton>
            )}
          </div>
          <div className={s.detail}>
            <div>
              <small>
                {w.historical ? "사이트 개선 기록" : "AI 작업 기록"} · {date}{" "}
                한국 시간
              </small>
              {w.runs?.length ? <p>{w.runs.join(" · ")}</p> : null}
              <h3>{w.title}</h3>
              <p>{w.summary}</p>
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
                        응답 확인 중 · 이전 {a.measured}/{a.expected}　이후{" "}
                        {b.measured}/{b.expected}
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
              {record.ideas.map((idea) => (
                <p key={idea}>제안 · {idea}</p>
              ))}
            </details>
          )}
        </>
      )}
      <p>
        출처 · Git 변경 이력, 공개 블로그, Google Search Console, Sanity 아침
        SEO 기록 {data.seo.length}일분. 발행된 일일 리포트와 검색 지표는 자동
        갱신돼요.
      </p>
    </section>
  );
}
