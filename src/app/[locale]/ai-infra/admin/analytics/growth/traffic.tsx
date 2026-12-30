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
  periodLabel,
  trafficPeriods,
  type TrafficPeriod,
  type Snapshot,
} from "@/lib/analytics/model";
import type { WindowStats, PageStat } from "@/lib/analytics/traffic";
import s from "./traffic.module.css";

const fmt = (n: number) => n.toLocaleString("ko-KR");
const people = (n: number) => fmt(n) + "명";
const regions = new Intl.DisplayNames("ko", { type: "region" });
const countryName = (code: string) =>
  !code ? "전체 국가" : code === "ZZ" ? "국가 미상" : regions.of(code);
const hour = (n: number) => String(n).padStart(2, "0") + "시";
function peak(hours: number[]) {
  const max = Math.max(...hours);
  if (!max) return "—";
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
      <div className={s.breakdown}>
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
  const place = countries.find((c) => c.code === code);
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
        <div className={s.scroll}>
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
              {[undefined, ...countries].map((c) => {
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
        <small>
          국가를 누르면 해당 국가의 그래프가 열려요. 기간별 인원은 중복을
          제외했어요.
        </small>
      </section>
      <section className={s.box}>
        <div className={s.row}>
          <h3>
            {countryName(code)} · {trend ? "일별 방문자" : "방문 시간"}
          </h3>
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
              {fmt(max)}회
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
                const i = Number(state.activeTooltipIndex);
                if (trend && daily[i]) pick(daily[i].date);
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
                cursor={{
                  fill: "var(--color-library-mint)",
                  fillOpacity: 0.35,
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
                  stroke="var(--color-library-focus)"
                  fill="var(--color-library-mint)"
                  fillOpacity={0.65}
                />
              ) : (
                <Bar
                  dataKey="count"
                  name="방문 시작"
                  unit="회"
                  isAnimationActive={false}
                  fill="var(--color-library-focus)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={22}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <small>
          {trend
            ? "날짜를 누르면 국가별 표도 바뀌어요. 사이트 전체에 기록이 없는 날은 비워 뒀어요."
            : "한국 시간 기준으로 선택한 기간의 방문 시작 횟수를 합산했어요."}
        </small>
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
  if (!values.length) return <p>조건에 맞는 페이지가 없어요.</p>;
  return (
    <ol className={s.ranks}>
      {values.map(({ path, value, views }, i) => (
        <li key={path}>
          <span>{i + 1}</span>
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
              <Pages values={limit ? stats.frequent : stats.engagement} time />
            </section>
          </div>
        </>
      ) : (
        <p role="status">이 기간에는 방문 기록이 없어요.</p>
      )}
    </>
  );
}

export function TrafficPanel({
  web,
  period,
  change,
  loading,
  reload,
}: {
  web?: Snapshot;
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
            　GA4 · 한국 시간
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
      {data && (data.end !== web.end || web.error) && (
        <p role="status">최근 수집이 지연돼 {data.end} 기준 기록을 표시해요.</p>
      )}
      {stats ? (
        <Story key={period} stats={stats} />
      ) : loading ? (
        <p role="status">방문 기록을 불러오고 있어요.</p>
      ) : (
        <p role="status">
          방문 기록이 아직 준비되지 않았어요.{" "}
          <PillButton onClick={reload}>다시 불러오기</PillButton>
        </p>
      )}
    </section>
  );
}
