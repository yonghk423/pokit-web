import { useState } from "react";
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PillButton } from "@/components/pill-button";
import {
  dateIn,
  shift,
  periodLabel,
  trafficPeriods,
  type TrafficPeriod,
  type Snapshot,
} from "@/lib/analytics/model";
import { dayRange, sample, type Growth } from "@/lib/analytics/growth/model";
import type { WindowStats, PageStat } from "@/lib/analytics/traffic";
import { useReportPage } from "../use-report-page";
import s from "./traffic.module.css";

const fmt = (n: number) => n.toLocaleString("ko-KR");
const people = (n: number) => fmt(n) + "명";
const regions = new Intl.DisplayNames("ko", { type: "region" });
const countryName = (code: string) =>
  !code ? "전체 국가" : code === "ZZ" ? "국가 미상" : regions.of(code);
const hour = (n: number) => String(n).padStart(2, "0") + "시";
function peak(hours: number[]) {
  const max = Math.max(...hours);
  const ties = hours.flatMap((v, i) => (v === max ? [hour(i)] : []));
  return ties.length > 2
    ? ties[0] + " 외 " + (ties.length - 1)
    : ties.join(" · ");
}
const duration = (v: number) => {
  const seconds = Math.round(v);
  return (
    (seconds >= 60 ? Math.floor(seconds / 60) + "분 " : "") +
    (seconds % 60) +
    "초"
  );
};

function Daylight({ stats }: { stats: WindowStats }) {
  const [view, setView] = useState("유입 경로");
  const { organic, organicStore, store, channels, storePages, organicPages } =
    stats;
  const pages = view !== "유입 경로",
    searchOnly = view === "검색 후 클릭";
  const items = pages
    ? (searchOnly ? organicPages : storePages).map((p) => ({
        name: p.path,
        users: p.value,
      }))
    : channels;
  return (
    <div className={s.hero}>
      <div className={s.estimate}>
        <h3>Daylight 자연 유입 추정</h3>
        <div className={s.number}>
          <strong>
            {fmt(organicStore)}
            <span>명</span>
          </strong>
          {organic > 0 && (
            <b>클릭률 {Number(((100 * organicStore) / organic).toFixed(2))}%</b>
          )}
        </div>
        <p>
          자연 검색으로 방문한 <b>{people(organic)}</b> 중 Daylight 앱스토어
          링크를 누른 사람이에요.
        </p>
        <small>
          기간 내 중복을 제외했어요. 앱 설치와 첫 실행은 확인할 수 없어요.
        </small>
      </div>
      <div className={s.breakdown} data-organic={searchOnly}>
        <div className={s.row}>
          <h3>
            {searchOnly ? "자연 검색 후 스토어 클릭" : "전체 스토어 클릭"}{" "}
            <em>{people(searchOnly ? organicStore : store)}</em>
          </h3>
          <div className={s.switcher}>
            {["유입 경로", "클릭 페이지", "검색 후 클릭"].map((label) => (
              <PillButton
                key={label}
                leadingIcon={false}
                aria-pressed={view === label}
                onClick={() => setView(label)}
              >
                {label}
              </PillButton>
            ))}
          </div>
        </div>
        <div className={s.bars}>
          {items.length ? (
            items.map(({ name, users }, i) => (
              <div
                className={s.bar}
                key={i}
                data-organic={searchOnly || name === "자연 검색"}
                title={name}
              >
                <span>{name}</span>
                <div>
                  <i style={{ width: (100 * users) / items[0].users + "%" }} />
                </div>
                <b>{people(users)}</b>
              </div>
            ))
          ) : (
            <p>
              이 기간에 기록된 {pages ? "클릭 페이지가" : "스토어 클릭이"}{" "}
              없어요.
            </p>
          )}
        </div>
        <small>
          {searchOnly && "자연 검색으로 들어와 스토어 링크를 누른 페이지예요. "}
          같은 사람이 여러 {pages ? "페이지" : "경로"}에 포함될 수 있어요.
        </small>
      </div>
    </div>
  );
}

function Visitors({ stats }: { stats: WindowStats }) {
  const { countries, daily, users } = stats;
  const [code, select] = useState("");
  const [day, pick] = useState(daily.at(-1)!.date);
  const [trend, setTrend] = useState(false);
  const [pickedHour, pickHour] = useState<number>();
  const place = countries.find((c) => c.code === code);
  const countriesPage = useReportPage(
    "국가별 방문자",
    countries.length,
    6,
    countries.findIndex((c) => c.code === code),
  );
  const allHours = Array.from({ length: 24 }, (_, i) =>
    countries.reduce((a, b) => a + b.hours[i], 0),
  );
  const hours = place?.hours ?? allHours;
  const dailyUsers = (i: number, region = place) =>
    daily[i].users == null
      ? null
      : region
        ? (region.daily[daily[i].date] ?? 0)
        : daily[i].users;
  const index = Math.max(
    0,
    daily.findIndex((d) => d.date === day),
  );
  const one = daily.length === 1;
  const data = trend
    ? daily.map((d, i) => ({ label: d.date.slice(5), count: dailyUsers(i) }))
    : hours.map((count, i) => ({ label: hour(i), count }));
  const max = Math.max(...hours);
  const focus = trend ? index : (pickedHour ?? hours.indexOf(max));
  function breakdown(i: number) {
    if (!data[i] || data[i].count === null) return [];
    return (place ? [place] : countries)
      .map((c) => ({
        code: c.code,
        count: trend ? (dailyUsers(i, c) ?? 0) : c.hours[i],
      }))
      .filter((c) => c.count > 0)
      .sort((a, b) => b.count - a.count);
  }
  function countryRows(entries: ReturnType<typeof breakdown>) {
    return entries.map((c) => (
      <li key={c.code}>
        <span>{countryName(c.code)}</span>
        <b>
          {fmt(c.count)}
          {trend ? "명" : "회"}
        </b>
      </li>
    ));
  }
  const selectedCountries = breakdown(focus);
  const peaks = hours.flatMap((v, i) =>
    v === max && max > 0 ? [hour(i)] : [],
  );
  return (
    <div className={s.grid}>
      <section className={s.box}>
        <div className={s.row}>
          <h3>
            국가별 방문자 <em>{people(users)}</em>
          </h3>
          {!one && (
            <select
              aria-label="국가별 방문 날짜"
              value={day}
              onChange={(e) => pick(e.target.value)}
            >
              {daily
                .slice()
                .reverse()
                .map((d) => (
                  <option key={d.date} value={d.date}>
                    {d.date}
                  </option>
                ))}
            </select>
          )}
        </div>
        <div className={s.countryTable}>
          <table aria-label="국가별 방문자와 최다 유입 시간">
            <thead>
              <tr>
                <th>국가</th>
                <th>{day.slice(5)}</th>
                {!one && <th>기간 전체</th>}
                <th>최다 유입</th>
              </tr>
            </thead>
            <tbody>
              {[
                undefined,
                ...countries.slice(countriesPage.start, countriesPage.end),
              ].map((c) => {
                const id = c?.code ?? "";
                const value = c ? dailyUsers(index, c) : daily[index].users;
                return (
                  <tr key={id} data-active={id === code}>
                    <td>
                      <PillButton
                        leadingIcon={false}
                        aria-pressed={id === code}
                        onClick={() => select(id)}
                      >
                        {countryName(id)}
                      </PillButton>
                    </td>
                    <td>{value === null ? "—" : people(value)}</td>
                    {!one && <td>{people(c?.users ?? users)}</td>}
                    <td>{peak(c?.hours ?? allHours)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {countriesPage.controls}
        <small>
          국가를 누르면 해당 국가의 그래프가 열려요. 기간별 인원은 중복을
          제외했어요.
        </small>
      </section>
      <section className={`${s.box} ${s.visitors}`} data-daily={trend}>
        <div className={s.row}>
          <div className={s.countryControl}>
            <h3>{trend ? "일별 방문자" : "방문 시간"}</h3>
            <select
              aria-label="방문 그래프 국가"
              value={code}
              onChange={(e) => select(e.target.value)}
            >
              <option value="">전체 국가</option>
              {countries.map((c) => (
                <option key={c.code} value={c.code}>
                  {countryName(c.code)}
                </option>
              ))}
            </select>
          </div>
          {!one && (
            <div className={s.switcher}>
              <PillButton
                leadingIcon={false}
                aria-pressed={!trend}
                onClick={() => setTrend(false)}
              >
                시간대
              </PillButton>
              <PillButton
                leadingIcon={false}
                aria-pressed={trend}
                onClick={() => setTrend(true)}
              >
                일별
              </PillButton>
            </div>
          )}
        </div>
        <p aria-live="polite">
          {trend ? (
            <>
              {day}　
              <b>
                {dailyUsers(index) == null
                  ? "기록 없음"
                  : people(dailyUsers(index)!)}
              </b>
              {!place && daily[index].store != null && (
                <small>
                  　스토어 클릭 {people(daily[index].store!)} · 자연 검색{" "}
                  {people(daily[index].organicStore!)}
                </small>
              )}
            </>
          ) : max ? (
            <>
              최다 유입　<b>{peaks.join(" · ")}</b>　
              {peaks.length > 1 ? "각 " : ""}
              <b>{fmt(max)}회</b>
            </>
          ) : (
            "방문 시작 기록이 없어요."
          )}
        </p>
        <div className={s.graph}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={data}
              margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              onClick={(state) => {
                if (state.activeTooltipIndex == null) return;
                const i = Number(state.activeTooltipIndex);
                if (!data[i]) return;
                if (trend) pick(daily[i].date);
                else pickHour(i);
              }}
            >
              <CartesianGrid
                vertical={false}
                stroke="var(--edge)"
                strokeDasharray="3 4"
              />
              <XAxis
                dataKey="label"
                minTickGap={18}
                fontSize={11}
                tickMargin={8}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                width={34}
                fontSize={11}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                isAnimationActive={false}
                filterNull={false}
                content={({ active, label }) => {
                  const i = data.findIndex((d) => d.label === label);
                  if (!active || i < 0) return null;
                  const entries = breakdown(i);
                  const count = data[i].count;
                  return (
                    <div className={s.countryTip}>
                      <b>
                        {trend ? daily[i].date : label} · {countryName(code)}
                      </b>
                      <div>
                        {count === null
                          ? "기록 없음"
                          : trend
                            ? "방문자 " + people(count)
                            : "방문 시작 " + fmt(count) + "회"}
                      </div>
                      {!place && entries.length > 0 && (
                        <ul>{countryRows(entries.slice(0, 4))}</ul>
                      )}
                      {!place && entries.length > 4 && (
                        <small>외 {entries.length - 4}개 국가</small>
                      )}
                    </div>
                  );
                }}
                cursor={{
                  fill: "var(--plot-teal)",
                  fillOpacity: 0.14,
                }}
              />
              {trend ? (
                <Area
                  type="linear"
                  dataKey="count"
                  name="방문자"
                  unit="명"
                  isAnimationActive={false}
                  dot={false}
                  strokeWidth={2}
                  stroke="var(--plot-teal)"
                  fill="var(--plot-teal)"
                  fillOpacity={0.16}
                />
              ) : (
                <Bar
                  dataKey="count"
                  name="방문 시작"
                  unit="회"
                  isAnimationActive={false}
                  fill="var(--plot-blue)"
                  maxBarSize={22}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <small>
          {trend
            ? "날짜를 누르면 국가별 표도 바뀌어요. 여러 국가에서 방문한 사람은 국가별로 중복될 수 있어요."
            : "한국 시간 기준이에요. 막대를 누르면 해당 시간의 국가별 방문 횟수를 볼 수 있어요."}
        </small>
        {!place && (
          <details className={s.breakdownList}>
            <summary>
              {trend ? daily[focus].date : hour(focus)} · 국가별{" "}
              {trend ? "방문자" : "방문 시작"}{" "}
              {selectedCountries.length > 0
                ? "(" + selectedCountries.length + "개국)"
                : ""}
            </summary>
            {selectedCountries.length ? (
              <ul>{countryRows(selectedCountries)}</ul>
            ) : (
              <small>이 구간에는 확인된 국가별 기록이 없어요.</small>
            )}
          </details>
        )}
      </section>
    </div>
  );
}

function Pages({
  values,
  time = false,
}: {
  values: PageStat[];
  time?: boolean;
}) {
  const page = useReportPage(
    time ? "체류 시간 순위" : "진입 페이지 순위",
    values.length,
    5,
  );
  if (!values.length) return <p>조건에 맞는 페이지가 없어요.</p>;
  return (
    <>
      <ol className={s.ranks} data-time={time} start={page.start + 1}>
        {values.slice(page.start, page.end).map(({ path, value, views }, i) => (
          <li key={path}>
            <span>{page.start + i + 1}</span>
            <div>
              {path}
              <i style={{ width: (100 * value) / values[0].value + "%" }} />
            </div>
            <b>
              {time ? duration(value) : fmt(value) + "회"}
              {time && <small>조회 {fmt(views!)}회</small>}
            </b>
          </li>
        ))}
      </ol>
      {page.controls}
    </>
  );
}

function Story({ stats }: { stats: WindowStats }) {
  const [limit, setLimit] = useState(false);
  return (
    <>
      {stats.users ? (
        <>
          <Daylight stats={stats} />
          <Visitors stats={stats} />
          <div className={s.grid}>
            <section className={s.box}>
              <div className={s.row}>
                <h3>가장 많이 진입한 페이지</h3>
              </div>
              <small>방문자가 처음 연 페이지 · 세션 수 기준</small>
              <Pages values={stats.landings} />
            </section>
            <section className={s.box}>
              <div className={s.row}>
                <h3>가장 오래 머문 페이지</h3>
                <PillButton
                  className={s.minimum}
                  aria-pressed={limit}
                  onClick={() => setLimit(!limit)}
                >
                  조회 5회 이상
                </PillButton>
              </div>
              <small>화면이 활성화된 시간 ÷ 페이지 조회 수</small>
              <Pages
                key={String(limit)}
                values={limit ? stats.frequent : stats.engagement}
                time
              />
            </section>
          </div>
        </>
      ) : (
        <p role="status">이 기간에는 방문 기록이 없어요.</p>
      )}
    </>
  );
}

function AiResults({
  growth,
  period,
}: {
  growth: Growth;
  period: TrafficPeriod;
}) {
  const data = growth.aiTraffic;
  const history = growth.work.filter((w) => w.fixed.length);
  const date = history.at(-1)?.date;
  const end = data?.chatTotals?.end;
  const searchEnd = Object.keys(data?.google ?? {})
    .sort()
    .at(-1);
  const totals = data?.chatTotals?.windows[period];
  const dates = (d?: string) => (d ? dayRange(shift(d, 1 - period), d) : []);
  const byDate = new Map(history.map((w) => [w.date, w]));
  function recommendations(key: "chat" | "google") {
    const answers = dates(date).map((day) => {
      const w = byDate.get(day);
      const { n, yes } = w ? sample(w, key) : { n: 0, yes: 0 };
      return { day, n, value: n ? yes : null };
    });
    const n = answers.reduce((sum, r) => sum + r.n, 0);
    const samples = answers.filter((r) => byDate.has(r.day));
    const asked = samples.reduce(
      (sum, r) => sum + (byDate.get(r.day)?.fixed.length ?? 0),
      0,
    );
    return {
      name: "Daylight 추천",
      metric: key,
      scope: key === "chat" ? "ChatGPT Search" : "Google AI Mode",
      end: date,
      unit: "회",
      value: n ? answers.reduce((sum, r) => sum + (r.value ?? 0), 0) : null,
      caption: asked
        ? samples.length + "일 점검 · 응답 " + fmt(n) + "/" + fmt(asked) + "건"
        : "점검 기록 없음",
      points: answers,
    };
  }
  const search = dates(searchEnd).map((day) => ({ day, ...data?.google[day] }));
  const measured = search.filter(
    (row): row is { day: string; clicks: number; impressions: number } =>
      row.clicks != null && row.impressions != null,
  );
  const chats = dates(end).map((day) => ({ day, ...data?.chat[day] }));
  const cards = [
    recommendations("chat"),
    {
      name: "POKIT Story 유입",
      metric: "webSessions",
      scope: "ChatGPT → 웹",
      end,
      unit: "세션",
      value: totals?.sessions,
      caption: "ChatGPT가 방문 출처인 세션",
      points: chats.map((r) => ({ day: r.day, value: r.sessions })),
    },
    {
      name: "Daylight 스토어 이동",
      metric: "clicks",
      scope: "ChatGPT → 웹 → App Store",
      end,
      unit: "세션",
      value: totals?.store,
      caption: "유입 후 스토어 링크 클릭",
      points: chats.map((r) => ({ day: r.day, value: r.store })),
    },
    recommendations("google"),
    {
      name: "Google AI 노출",
      metric: "impressions",
      scope: "AI 개요 + AI Mode",
      end: searchEnd,
      unit: "회",
      value: measured.length
        ? measured.reduce((sum, r) => sum + r.impressions, 0)
        : null,
      caption: measured.length
        ? measured.length + "일 집계 · POKIT Story"
        : "실적 대기",
      points: search.map((r) => ({ day: r.day, value: r.impressions })),
    },
    {
      name: "Google AI 클릭",
      metric: "clicks",
      scope: "AI 개요 + AI Mode",
      end: searchEnd,
      unit: "회",
      value: measured.length
        ? measured.reduce((sum, r) => sum + r.clicks, 0)
        : null,
      caption: measured.length
        ? measured.length + "일 집계 · POKIT Story"
        : "실적 대기",
      points: search.map((r) => ({ day: r.day, value: r.clicks })),
    },
  ];
  const today = dateIn("Asia/Seoul");
  const delayed =
    data &&
    [data.chatChecked, data.googleChecked, data.storeChecked].some(
      (d) => !d || d < shift(today, -1),
    );
  return (
    <section className={s.ai} aria-label="Daylight 추천과 실제 유입">
      <div className={s.row}>
        <h3>Daylight 추천과 실제 유입</h3>
        <small>최근 {period}일 · 출처별 집계일 기준</small>
      </div>
      <div className={s.results}>
        {cards.map((card, i) => {
          const { name, scope, value, unit, end, caption, points, metric } = card;
          const color = "var(--current)";
          return (
            <div key={scope + name} className={s.result} data-metric={metric}>
              <small>{scope}</small>
              <h4>{name}</h4>
              <strong>
                {value == null ? "—" : fmt(value)}
                {value != null && <span>{unit}</span>}
              </strong>
              <small>{caption}</small>
              {period > 1 && (
                <div className={s.trend}>
                  {points.some((p) => p.value != null) && (
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart
                        data={points}
                        margin={{ left: 4, right: 4, top: 5, bottom: 4 }}
                      >
                        <XAxis hide dataKey="day" />
                        <YAxis
                          hide
                          domain={[0, (max: number) => Math.max(1, max)]}
                        />
                        <Tooltip
                          formatter={(v) => [String(v) + unit, name]}
                          labelFormatter={(label) => String(label)}
                          allowEscapeViewBox={{ y: true }}
                        />
                        <Area
                          type="linear"
                          dataKey="value"
                          connectNulls={false}
                          strokeWidth={2}
                          stroke={color}
                          fill={color}
                          fillOpacity={0.12}
                          isAnimationActive={false}
                          dot={
                            points.filter((p) => p.value != null).length === 1
                              ? { r: 3, fill: color }
                              : false
                          }
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  )}
                </div>
              )}
              <small>
                {end ? end + " 기준" : "집계 전"} ·{" "}
                {i >= 4 ? "미국 태평양 시간" : "한국 시간"}
              </small>
            </div>
          );
        })}
      </div>
      <p>
        매일 같은 6개 질문에서 Daylight를 추천한 횟수예요. 미측정과 별도 7문항은
        제외해요. 어떤 추천이 방문으로 이어졌는지는 알 수 없어요. 스토어 이동은
        앱 설치 전 단계예요.
      </p>
      {delayed && (
        <p role="status">
          일부 API 수집이 지연돼 마지막으로 확인한 실적을 표시해요.
        </p>
      )}
    </section>
  );
}

export function TrafficPanel({
  growth,
  web,
  period,
  change,
  loading,
  reload,
}: {
  web?: Snapshot;
  growth?: Growth;
  period: TrafficPeriod;
  change: (n: TrafficPeriod) => void;
  loading: boolean;
  reload: () => void;
}) {
  const data = web?.traffic,
    stats = data?.windows[period];
  return (
    <section className={s.traffic}>
      <div className={s.row}>
        <div>
          <h2>POKIT Story → Daylight</h2>
          <small>
            {stats &&
              (period === 1
                ? data?.end
                : stats.daily[0].date +
                  " ~ " +
                  data?.end +
                  " · 최근 " +
                  period +
                  "일")}
            {stats && " · "}GA4 · 한국 시간
          </small>
        </div>
        <div className={s.periods} role="group" aria-label="성과 조회 기간">
          {trafficPeriods.map((n) => (
            <PillButton
              key={n}
              aria-pressed={period === n}
              onClick={() => change(n)}
            >
              {periodLabel(n)}
            </PillButton>
          ))}
        </div>
      </div>
      {growth && <AiResults growth={growth} period={period} />}
      {data && (data.end !== web.end || web.error) && (
        <p role="status">최근 수집이 지연돼 {data.end} 기준 기록을 표시해요.</p>
      )}
      {stats ? (
        <Story key={period} stats={stats} />
      ) : loading ? (
        <p className={s.missing} role="status">
          방문 기록을 불러오고 있어요.
        </p>
      ) : (
        <p className={s.missing} role="status">
          방문 기록이 아직 준비되지 않았어요.
          <PillButton onClick={reload}>다시 불러오기</PillButton>
        </p>
      )}
    </section>
  );
}
