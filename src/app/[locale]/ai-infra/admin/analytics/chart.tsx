import { useId, useState } from "react";
import { max } from "d3-array";
import { scaleLinear } from "d3-scale";
import { area, curveMonotoneX, line } from "d3-shape";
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
  const uid = useId();
  const data = fact.points.slice(-fact.period);
  const before = fact.points.slice(0, -fact.period);
  const h = mini ? 42 : 182,
    w = mini ? 170 : 600;
  const x = scaleLinear([0, data.length - 1], [12, w - 12]);
  const y = scaleLinear(
    [0, max(mini ? data : fact.points, (p) => p.value ?? 0) || 1],
    [h - 6, 8],
  ).nice(4);
  const path = line<Point>()
    .defined((p) => p.value != null)
    .x((_, i) => x(i))
    .y((p) => y(p.value!))
    .curve(curveMonotoneX);
  const fill = area<Point>()
    .defined((p) => p.value != null)
    .x((_, i) => x(i))
    .y0(y(0))
    .y1((p) => y(p.value!))
    .curve(curveMonotoneX);
  const bars = bar || fact.period === 1;
  const width = Math.min((w / fact.period) * 0.36, 24);
  const mark = (points: Point[], old = false) => (
    <g opacity={old ? 0.42 : 1}>
      {!bars && (
        <>
          {!old && <path d={fill(points) ?? ""} fill={"url(#" + uid + ")"} />}
          <path
            d={path(points) ?? ""}
            fill="none"
            stroke="currentColor"
            strokeDasharray={old ? "5 5" : undefined}
            strokeWidth={mini ? 1.8 : 2.4}
            vectorEffect="non-scaling-stroke"
          />
        </>
      )}
      {points.map((p, i) =>
        p.value == null ? null : bars ? (
          <rect
            key={p.date}
            x={x(i) + (old ? -width : 0)}
            y={y(p.value)}
            width={width - 1}
            height={y(0) - y(p.value)}
            fill="currentColor"
            rx="2"
          />
        ) : (
          (!mini || data.length <= 7 || i === data.length - 1) && (
            <circle
              key={p.date}
              cx={x(i)}
              cy={y(p.value)}
              r={hover === i ? 5 : mini ? 1.8 : 2.6}
              fill="currentColor"
            />
          )
        ),
      )}
    </g>
  );
  const index = hover ?? data.length - 1;
  return (
    <>
      <svg
        className={mini ? styles.mini : styles.plot}
        viewBox={`0 0 ${w} ${h}`}
        preserveAspectRatio="none"
        aria-hidden="true"
        onPointerLeave={() => setHover(null)}
        onPointerMove={
          mini
            ? undefined
            : (e) => {
                const box = e.currentTarget.getBoundingClientRect();
                setHover(
                  Math.min(
                    data.length - 1,
                    Math.max(
                      0,
                      Math.round(
                        x.invert(((e.clientX - box.left) * w) / box.width),
                      ),
                    ),
                  ),
                );
              }
        }
      >
        <defs>
          <linearGradient id={uid} x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".2" />
            <stop offset="1" stopColor="currentColor" stopOpacity=".015" />
          </linearGradient>
        </defs>
        {!mini &&
          y
            .ticks(4)
            .map((v) => (
              <line
                key={v}
                x1="0"
                x2={w}
                y1={y(v)}
                y2={y(v)}
                stroke="currentColor"
                opacity=".14"
              />
            ))}
        {!mini && mark(before, true)}
        {mark(data)}
        {hover !== null && !mini && (
          <line
            x1={x(index)}
            x2={x(index)}
            y1="0"
            y2={h}
            stroke="currentColor"
            strokeDasharray="2 3"
          />
        )}
      </svg>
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
  const scale = scaleLinear(
    [0, max(rank.rows, (row) => row.value) || 1],
    [0, 100],
  );
  return (
    <table className={styles.ranking}>
      <caption>{rank.title}</caption>
      <tbody>
        {rank.rows.length ? (
          rank.rows.map(({ label, value }, i) => (
            <tr key={i}>
              <td>
                <span title={label}>{label}</span>
                <i style={{ width: scale(value) + "%" }} />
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
