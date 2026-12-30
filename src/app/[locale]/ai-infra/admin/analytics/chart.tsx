import { useState, useMemo } from "react";
import { Chart, type Options } from "./engine";
import {
  format,
  metrics,
  range,
  sources,
  delta,
  type Evidence,
  type Point,
  type Rank,
} from "@/lib/analytics/model";
import styles from "./analytics.module.css";

export function Plot({
  fact,
  mini = false,
  bar = false,
}: {
  fact: Evidence;
  mini?: boolean;
  bar?: boolean;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const data = useMemo(() => fact.points.slice(-fact.period), [fact]);
  const before = useMemo(() => fact.points.slice(0, -fact.period), [fact]);
  const options = useMemo<Options>(
    () => (color) => {
      const bars = bar || fact.period === 1;
      const series = (points: Point[], old = false) => ({
        type: bars ? "bar" : "line",
        data: points.map((p) => p.value),
        barMaxWidth: 24,
        smooth: 0.25,
        symbol: "circle",
        symbolSize: mini ? 4 : 6,
        showSymbol: !mini || fact.period <= 7,
        itemStyle: { color: color("green"), opacity: old ? 0.42 : 1 },
        lineStyle: { type: old ? "dashed" : "solid", opacity: old ? 0.42 : 1 },
        areaStyle: old || bars ? undefined : { opacity: 0.12 },
        silent: mini,
      });
      return {
        grid: { left: 8, right: 8, top: 8, bottom: 6 },
        xAxis: {
          type: "category",
          show: false,
          data: data.map((p) => p.date),
          boundaryGap: bars,
        },
        yAxis: {
          type: "value",
          min: 0,
          splitNumber: 4,
          axisLabel: { show: false },
          splitLine: {
            show: !mini,
            lineStyle: { color: color("library-rule"), opacity: 0.45 },
          },
        },
        tooltip: mini ? undefined : { trigger: "axis", showContent: false },
        series: mini ? [series(data)] : [series(before, true), series(data)],
      };
    },
    [fact, bar, mini, data, before],
  );
  const index = hover ?? data.length - 1;
  return (
    <>
      <Chart
        options={options}
        className={mini ? styles.mini : styles.plot}
        axis={!mini}
        pick={mini ? undefined : setHover}
        leave={() => setHover(null)}
      />
      {!mini && (
        <>
          <div className={styles.row}>
            <small>{data[0]?.date}</small>
            <small>{data.at(-1)?.date}</small>
          </div>
          <div className={styles.legend}>
            <strong>
              ● {data[index].date.slice(5)}　
              {format(fact.id, data[index].value)}
            </strong>
            <span>
              ◌ {before[index].date.slice(5)}　
              {format(fact.id, before[index].value)}
            </span>
          </div>
          <details>
            <summary>일별 데이터 표</summary>
            <table>
              <thead>
                <tr>
                  <th>날짜</th>
                  <th>현재</th>
                  <th>비교일</th>
                  <th>직전</th>
                </tr>
              </thead>
              <tbody>
                {data.map((p, i) => (
                  <tr key={p.date}>
                    <td>{p.date.slice(5)}</td>
                    <td>{format(fact.id, p.value)}</td>
                    <td>{before[i].date.slice(5)}</td>
                    <td>{format(fact.id, before[i].value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </>
  );
}
export function Detail({ fact, bar }: { fact: Evidence; bar: boolean }) {
  const [source, title, , description] = metrics[fact.id];
  return (
    <>
      <div className={styles.row}>
        <small>{sources[source]}</small>
        <small>{range(fact.end, fact.period)}</small>
      </div>
      <h2>
        {title}　{format(fact.id, fact.value)}
      </h2>
      <p>
        직전 {fact.period}일 {format(fact.id, fact.previous)} · {delta(fact)}
      </p>
      <Plot key={fact.id + fact.end + fact.period} fact={fact} bar={bar} />
      <small>
        {description} · {fact.zone}
        {source !== "search" && " · 최근 수치 잠정"}
      </small>
    </>
  );
}
export function Ranking({ rank }: { rank: Rank }) {
  const peak = Math.max(1, ...rank.rows.map((r) => r.value));
  return (
    <table className={styles.ranking}>
      <caption>{rank.title}</caption>
      <tbody>
        {rank.rows.length ? (
          rank.rows.map(({ label, value }, i) => (
            <tr key={i}>
              <td>
                <span title={label}>{label}</span>
                <i style={{ width: (100 * value) / peak + "%" }} />
              </td>
              <td>
                {value.toLocaleString("ko-KR")} {rank.unit}
              </td>
            </tr>
          ))
        ) : (
          <tr>
            <td>조회된 항목이 없어요.</td>
          </tr>
        )}
      </tbody>
    </table>
  );
}
