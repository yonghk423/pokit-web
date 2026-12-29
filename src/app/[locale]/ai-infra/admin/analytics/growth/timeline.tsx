import { useState, useEffect, useRef } from "react";
import { scaleBand, scaleLinear } from "d3-scale";
import { area, curveMonotoneX } from "d3-shape";
import { engines, sample, type Growth } from "@/lib/analytics/growth/model";
import s from "./panel.module.css";
export function Timeline({
  data,
  days,
  date,
  select,
  metric,
}: {
  data: Growth;
  days: string[];
  date: string;
  select: (date: string) => void;
  metric: "clicks" | "impressions";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(880);
  useEffect(() => {
    const o = new ResizeObserver(([entry]) =>
      setWidth(Math.max(260, Math.floor(entry.contentRect.width))),
    );
    o.observe(ref.current!);
    return () => o.disconnect();
  }, []);
  const map = new Map(data.work.map((w) => [w.date, w]));
  const x = scaleBand<string>()
    .domain(days)
    .range([76, width - 12])
    .paddingInner(0.15);
  const center = (d: string) => x(d)! + x.bandwidth() / 2;
  const value = (d: string) => data.site[d]?.[metric];
  const y = scaleLinear()
    .domain([0, Math.max(1, ...days.map((d) => value(d) ?? 0))])
    .nice()
    .range([105, 15]);
  const path = area<string>()
    .defined((d) => value(d) != null)
    .x(center)
    .y0(105)
    .y1((d) => y(value(d)))
    .curve(curveMonotoneX)(days);
  const [hover, setHover] = useState("");
  const active = days.includes(hover)
    ? hover
    : days.includes(date)
      ? date
      : days[0];
  const focused = map.get(active);
  const ink = "var(--color-library-focus)";
  const step = Math.ceil(
    days.length / Math.max(2, Math.floor((width - 76) / 64)),
  );
  return (
    <div ref={ref}>
      <svg
        width="100%"
        height="242"
        role="img"
        aria-label="날짜별 검색 성과, 발행 작업, 세 그룹의 추천 비율. 아래 날짜 선택으로 상세 기록을 확인할 수 있습니다."
        onPointerLeave={() => setHover("")}
      >
        {y.ticks(3).map((t) => (
          <g key={t}>
            <text x={60} y={y(t) + 4} textAnchor="end">
              {t}
            </text>
            <line
              x1={76}
              x2={width - 12}
              y1={y(t)}
              y2={y(t)}
              stroke="var(--edge)"
              strokeDasharray="3 4"
            />
          </g>
        ))}
        <path
          d={path ?? ""}
          fill={ink}
          fillOpacity=".1"
          stroke={ink}
          strokeWidth="1.5"
        />
        {["작업", "Google 6", "ChatGPT 6", "별도 7"].map((t, i) => (
          <text key={t} x={0} y={133 + i * 23}>
            {t}
          </text>
        ))}
        {days.map((d, i) => {
          const w = map.get(d),
            left = x(d)!,
            bw = x.bandwidth();
          return (
            <g key={d}>
              {value(d) != null && (
                <circle
                  cx={center(d)}
                  cy={y(value(d))}
                  r={active === d ? 4 : Math.min(x.step() / 2, 1.8)}
                  fill={ink}
                />
              )}
              {i % step === 0 && left < width - 35 && (
                <text x={center(d)} textAnchor="middle" y={229}>
                  {d.slice(5).replace("-", "/")}
                </text>
              )}
              {w && (
                <>
                  <rect
                    x={left}
                    width={bw}
                    y={122}
                    height={12}
                    rx={2}
                    fill={
                      w.historical
                        ? "var(--color-library-navy)"
                        : !w.published
                          ? "var(--edge)"
                          : w.created
                            ? "var(--color-village-terracotta)"
                            : "var(--color-library-pine)"
                    }
                  />
                  {engines.map((key, j) => {
                    const { rate } = sample(w, key);
                    return (
                      <rect
                        key={key}
                        x={left}
                        y={144 + 23 * j}
                        rx={2}
                        width={bw}
                        height={15}
                        fill={
                          rate === null
                            ? "none"
                            : rate === 0
                              ? "var(--edge)"
                              : ink
                        }
                        fillOpacity={rate ? 0.52 + rate * 0.0048 : 1}
                        stroke={rate === null ? "var(--edge)" : "none"}
                        strokeDasharray="2 2"
                      />
                    );
                  })}
                </>
              )}
              {active === d && (
                <rect
                  x={left - 1}
                  width={bw + 2}
                  y={4}
                  height={207}
                  fill={ink}
                  fillOpacity=".07"
                  stroke={ink}
                  rx={4}
                />
              )}
              <rect
                className={s.hit}
                x={center(d) - x.step() / 2}
                width={x.step()}
                height={215}
                fill="transparent"
                onPointerEnter={() => setHover(d)}
                onClick={() => {
                  setHover("");
                  if (w) select(d);
                }}
              />
            </g>
          );
        })}
      </svg>
      <div className={s.readout}>
        {active}　{metric === "clicks" ? "클릭" : "노출"} {value(active) ?? "—"}
        　
        {focused?.historical
          ? focused.title
          : focused &&
            engines.map((k) => {
              const a = sample(focused, k);
              return (
                <span key={k}>
                  {k === "google"
                    ? "Google"
                    : k === "chat"
                      ? "ChatGPT"
                      : "별도"}{" "}
                  {a.n ? a.yes + "/" + a.n : "—"}　
                </span>
              );
            })}
      </div>
      <small>
        작업　
        <span style={{ color: "var(--color-library-navy)" }}>■ 초기 개선</span>
        　<span className={s.red}>■ 신규 포함</span>　■ 보강·점검　◻ 미발행　
        /　추천　<span className={s.green}>■ 추천 있음</span>　회색 0건　점선
        미측정
      </small>
    </div>
  );
}
