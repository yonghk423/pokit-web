import { useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PillButton } from "@/components/pill-button";
import type { Referrer, WindowStats } from "@/lib/analytics/traffic";
import s from "./referrals.module.css";

const scopes = { sites: "사이트", ai: "AI 서비스", all: "전체" };
const series = { sessions: "방문 횟수", users: "방문자", store: "클릭 인원" };
const colors = ["teal", "blue", "violet"];
const num = (n: number) => n.toLocaleString("ko-KR");
const people = (n: number | null) => (n === null ? "—" : num(n) + "명");
const rate = (a: number | null, b: number) =>
  a === null || !b ? null : (100 * a) / b;
const pct = (n: number | null) =>
  n === null
    ? "—"
    : n.toLocaleString("ko-KR", { maximumFractionDigits: 2 }) + "%";
const order = {
  store: ["클릭 인원", (r: Referrer) => r.store],
  rate: ["클릭률", (r: Referrer) => rate(r.store, r.users)],
  users: ["방문자", (r: Referrer) => r.users],
  sessions: ["방문 횟수", (r: Referrer) => r.sessions],
  engaged: ["참여율", (r: Referrer) => rate(r.engaged, r.sessions)],
} as const;
function name(r: Referrer) {
  if (r.kind === "direct") return "직접 방문";
  if (r.kind === "unknown") return "출처 미상";
  return r.source;
}
function duration(r: Referrer) {
  if (!r.sessions) return "—";
  const seconds = Math.round(r.seconds / r.sessions);
  return (
    (seconds >= 60 ? Math.floor(seconds / 60) + "분 " : "") +
    (seconds % 60) +
    "초"
  );
}

function Trend({
  sites,
  daily,
}: {
  sites: Referrer[];
  daily: WindowStats["daily"];
}) {
  const [metric, change] = useState<keyof typeof series>("sessions");
  const unit = metric === "sessions" ? "회" : "명";
  const data = daily.map(({ date, users, store }) => ({
    date,
    values: sites.map((site) => {
      if (users === null) return null;
      if (metric === "store") {
        if (!site.dailyStore || store === null) return null;
        return site.dailyStore[date] ?? 0;
      }
      if (!site.daily) return null;
      return site.daily[date]?.[metric] ?? 0;
    }),
  }));
  const one = daily.length === 1;
  const available = data.some((d) => d.values[0] !== null);
  const peak = one ? Math.max(1, ...data[0].values.map((v) => v ?? 0)) : 1;
  return (
    <div className={s.trend}>
      <div className={s.row}>
        <h4>{one ? daily[0].date + " 유입 비교" : "일별 유입 추이"}</h4>
        <select
          aria-label="일별 유입 지표"
          value={metric}
          onChange={(e) => change(e.target.value as keyof typeof series)}
        >
          {Object.entries(series).map(([k, v]) => (
            <option value={k} key={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <div className={s.legend}>
        {sites.map((site, i) => (
          <span key={site.source} data-ink={colors[i]}>
            {name(site)}
          </span>
        ))}
      </div>
      {!available ? (
        <p role="status">선택한 지표의 일별 집계를 불러오지 못했어요.</p>
      ) : one ? (
        <div className={s.bars}>
          {sites.map((r, i) => {
            const value = data[0].values[i];
            return (
              <div key={r.source} data-ink={colors[i]}>
                <span>{name(r)}</span>
                <i style={{ width: (100 * (value ?? 0)) / peak + "%" }} />
                <b>{value === null ? "—" : num(value) + unit}</b>
              </div>
            );
          })}
        </div>
      ) : (
        <div className={s.plot} aria-label={"일별 " + series[metric] + " 비교"}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={data}
              margin={{ top: 12, right: 16, bottom: 4, left: 0 }}
            >
              <CartesianGrid
                vertical={false}
                stroke="var(--rule)"
                strokeDasharray="3 4"
              />
              <XAxis
                dataKey="date"
                tickFormatter={(v) => v.slice(5)}
                minTickGap={20}
                fontSize={11}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                allowDecimals={false}
                width={32}
                fontSize={11}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                filterNull={false}
                isAnimationActive={false}
                content={({ active, payload, label }) =>
                  active && payload?.length ? (
                    <div className={s.tip}>
                      <strong>{label}</strong>
                      {payload.map((item) => (
                        <div key={String(item.dataKey)}>
                          <span>{item.name}</span>
                          <b>
                            {item.value == null
                              ? "—"
                              : num(Number(item.value)) + unit}
                          </b>
                        </div>
                      ))}
                    </div>
                  ) : null
                }
              />
              {sites.map((site, i) => (
                <Line
                  key={site.source}
                  dataKey={"values." + i}
                  name={name(site)}
                  type="linear"
                  isAnimationActive={false}
                  stroke={"var(--plot-" + colors[i] + ")"}
                  strokeWidth={i ? 1.6 : 2.5}
                  strokeDasharray={
                    i === 1 ? "6 3" : i === 2 ? "2 3" : undefined
                  }
                  dot={daily.length <= 30 ? { r: 2 } : false}
                  activeDot={{ r: 4 }}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
      <small>
        {sites.length > 1 && "선택한 유입처와 상위 유입처를 비교해요. "}집계가
        없는 날은 비워 둬요.
      </small>
    </div>
  );
}

export function Referrals({ stats }: { stats: WindowStats }) {
  const report = stats.referrals;
  const [scope, setScope] = useState<keyof typeof scopes>(() =>
    report?.sites.some((r) => r.kind === "site" || r.kind === "ai")
      ? "sites"
      : "all",
  );
  const [sort, setSort] = useState<keyof typeof order>("store");
  const [selected, select] = useState("");
  const [sortLabel, get] = order[sort];
  if (!report)
    return <p role="status">사이트별 유입은 다음 GA4 집계 후 표시돼요.</p>;
  const rows = report.sites
    .filter(
      (r) =>
        scope === "all" ||
        r.kind === "ai" ||
        (scope === "sites" && r.kind === "site"),
    )
    .sort(
      (a, b) =>
        (get(b) ?? -1) - (get(a) ?? -1) ||
        b.users - a.users ||
        b.sessions - a.sessions,
    );
  const current = rows.find((r) => r.source === selected) ?? rows[0];
  const compared = current
    ? [current, ...rows.filter((r) => r !== current).slice(0, 2)]
    : [];
  const showAll = scope === "all";
  return (
    <section className={s.sources} aria-label="유입 사이트별 Daylight 전환">
      <div className={s.row}>
        <h3>유입 사이트별 Daylight 전환</h3>
        <div className={s.filters} role="group" aria-label="유입처 필터">
          {(Object.keys(scopes) as (keyof typeof scopes)[]).map((k) => (
            <PillButton
              key={k}
              leadingIcon={false}
              aria-pressed={scope === k}
              onClick={() => {
                setScope(k);
                select("");
              }}
            >
              {scopes[k]}
            </PillButton>
          ))}
        </div>
      </div>
      <div className={s.row}>
        <small>
          {scope === "ai"
            ? "GA4에서 서비스 이름이나 도메인이 확인된 AI 유입만 표시해요."
            : showAll
              ? "직접 방문과 출처 미상을 포함해요."
              : "직접 방문과 출처 미상은 전체에서 볼 수 있어요."}
        </small>
        <select
          aria-label="유입처 정렬"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value as keyof typeof order);
            select("");
          }}
        >
          {Object.entries(order).map(([k, [label]]) => (
            <option key={k} value={k}>
              {label}순
            </option>
          ))}
        </select>
      </div>
      {current ? (
        <>
          {selected && current.source !== selected && (
            <small>선택한 유입처의 기록이 없어 이 기간의 1위를 표시해요.</small>
          )}
          <div className={s.summary} aria-live="polite">
            <strong>{name(current)}</strong>
            <span>
              방문자 <b>{people(current.users)}</b>
            </span>
            <span aria-hidden="true">→</span>
            <span>
              앱스토어 클릭 <b>{people(current.store)}</b>
            </span>
            <span>
              클릭률 <b>{pct(rate(current.store, current.users))}</b>
            </span>
          </div>
          <div className={s.scroll} key={scope + sort + stats.daily.length}>
            <table aria-label={"유입 사이트별 전환 순위 · " + sortLabel + "순"}>
              <thead>
                <tr>
                  <th scope="col">유입처</th>
                  <th scope="col">방문자</th>
                  <th className={s.extra} scope="col">
                    방문 횟수
                  </th>
                  <th className={s.extra} scope="col">
                    참여율
                  </th>
                  <th className={s.extra} scope="col">
                    평균 참여 시간
                  </th>
                  <th className={s.clicks} scope="col">
                    클릭 인원
                  </th>
                  <th className={s.clicks} scope="col">
                    클릭률
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((site) => {
                  const conversion = rate(site.store, site.users);
                  return (
                    <tr
                      key={site.source}
                      data-selected={site === current}
                      onClick={() => select(site.source)}
                    >
                      <td>
                        <PillButton
                          leadingIcon={false}
                          aria-pressed={site === current}
                        >
                          {name(site)}
                        </PillButton>
                      </td>
                      <td>{people(site.users)}</td>
                      <td className={s.extra}>{num(site.sessions)}회</td>
                      <td className={s.extra}>
                        {pct(rate(site.engaged, site.sessions))}
                      </td>
                      <td className={s.extra}>{duration(site)}</td>
                      <td className={s.clicks}>{people(site.store)}</td>
                      <td className={s.clicks}>
                        {pct(conversion)}
                        {conversion !== null && (
                          <i>
                            <span style={{ width: conversion + "%" }} />
                          </i>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <small>
            유입처를 누르면 일별 추이와 진입 페이지를 볼 수 있어요. 클릭률은
            해당 유입처의 방문자 중 앱스토어 링크를 누른 사람의 비율이에요.
          </small>
          <div className={s.detail}>
            <Trend sites={compared} daily={stats.daily} />
            <div className={s.landings}>
              <h4>{name(current)} · 진입 페이지</h4>
              <small>
                활성 사용자 {people(current.active)} · 방문{" "}
                {num(current.sessions)}회 · 참여율{" "}
                {pct(rate(current.engaged, current.sessions))} · 방문당 평균
                참여 {duration(current)}
              </small>
              {current.landings?.length ? (
                <ol aria-label="선택한 유입처의 진입 페이지">
                  {current.landings.map((page) => (
                    <li key={page.path}>
                      <span>{page.path}</span>
                      <b>{num(page.value)}회</b>
                    </li>
                  ))}
                </ol>
              ) : (
                <p role="status">
                  {current.landings
                    ? "확인된 공개 진입 페이지가 없어요."
                    : "진입 페이지 집계가 지연되고 있어요."}
                </p>
              )}
            </div>
          </div>
        </>
      ) : (
        <p role="status">
          {scope === "ai"
            ? "이 기간에 식별된 AI 서비스 유입이 없어요."
            : "이 기간에 표시할 유입처가 없어요."}
        </p>
      )}
      <small>
        GA4 세션 소스 기준 · 같은 사람은 유입처마다 한 번씩 집계돼요. 앱 설치
        여부는 알 수 없어요.
        {report.limited && " 공개 범위에 맞는 상위 유입처만 표시해요."}
        {rows.some((r) => r.store === null) &&
          " 클릭 집계가 없는 곳은 —로 표시해요."}
      </small>
    </section>
  );
}
