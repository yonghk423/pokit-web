import { useState, useMemo } from "react";
import { Comparison } from "./engine";
import {
  format,
  metrics,
  range,
  sources,
  delta,
  type Evidence,
  type Rank,
} from "@/lib/analytics/model";
import styles from "./analytics.module.css";

export function changeColor(fact: Evidence) {
  const change = (fact.change ?? 0) * (fact.id === "position" ? -1 : 1);
  return change === 0 ? undefined : change > 0 ? styles.up : styles.down;
}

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
  const index = hover ?? data.length - 1;
  return (
    <>
      <div className={mini ? styles.mini : styles.plot} aria-hidden={mini}>
        <Comparison
          current={data}
          previous={before}
          mini={mini}
          bars={bar || fact.period === 1}
          pick={mini ? undefined : setHover}
          leave={() => setHover(null)}
        />
      </div>
      {!mini && (
        <>
          <div className={styles.row}>
            <small>{data[0]?.date}</small>
            <small>{data.at(-1)?.date}</small>
          </div>
          <div className={styles.legend}>
            <strong>
              {data[index].date.slice(5)}　
              <span className={styles.value}>
                {format(fact.id, data[index].value)}
              </span>
            </strong>
            <span>
              {before[index].date.slice(5)}　
              <span className={styles.comparison}>
                {format(fact.id, before[index].value)}
              </span>
            </span>
          </div>
          <details>
            <summary>일별 데이터 표</summary>
            <table className={styles.daily}>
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
        {title}　
        <span className={styles.value}>{format(fact.id, fact.value)}</span>
      </h2>
      <p>
        직전 {fact.period}일{" "}
        <span className={styles.comparison}>
          {format(fact.id, fact.previous)}
        </span>{" "}
        · <span className={changeColor(fact)}>{delta(fact)}</span>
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
