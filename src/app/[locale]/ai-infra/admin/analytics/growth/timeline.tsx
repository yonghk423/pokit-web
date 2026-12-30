import { AreaChart, Area, CartesianGrid, XAxis, YAxis } from "recharts";
import { useState, useEffect, useRef } from "react";
import {
  engines,
  recorded,
  sample,
  performanceLabels,
  performanceSeries,
  type PerformanceKey,
  type Growth,
} from "@/lib/analytics/growth/model";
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
  metric: PerformanceKey;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(240);
  useEffect(() => {
    const o = new ResizeObserver(([entry]) =>
      setWidth(Math.max(200, Math.floor(entry.contentRect.width))),
    );
    o.observe(ref.current!);
    return () => o.disconnect();
  }, []);
  const map = new Map(data.work.map((w) => [w.date, w]));
  const band = (width - 88) / Math.max(1, days.length);
  const series = performanceSeries(data, metric, days);
  const rate = metric === "google" || metric === "chat";

  const [hover, setHover] = useState("");
  const active = days.includes(hover)
    ? hover
    : days.includes(date)
      ? date
      : days[0];
  const value = series.find((p) => p.day === active)?.value;
  const focused = map.get(active);
  const ink = rate ? "var(--color-library-navy)" : "var(--color-library-focus)";
  const step = Math.ceil(
    days.length / Math.max(2, Math.floor((width - 76) / 64)),
  );
  return (
    <div ref={ref} style={{ position: "relative" }}>
      <div
        style={{
          position: "absolute",
          inset: "0 0 auto",
          pointerEvents: "none",
        }}
      >
        <AreaChart
          width={width}
          height={151}
          data={series}
          margin={{ top: 15, bottom: 10, left: 16, right: 12 }}
        >
          <CartesianGrid
            vertical={false}
            stroke="var(--edge)"
            strokeDasharray="3 4"
          />
          <XAxis dataKey="day" hide scale="band" />
          <YAxis
            unit={rate ? "%" : ""}
            allowDecimals={false}
            domain={rate ? [0, 100] : [0, "auto"]}
            width={60}
            tickCount={4}
            axisLine={false}
            tickLine={false}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke={ink}
            fill={ink}
            fillOpacity={0.1}
            isAnimationActive={false}
            dot={({ cx, cy, index }) => (
              <circle
                key={index}
                cx={cx}
                cy={cy}
                fill={ink}
                r={
                  cy == null
                    ? 0
                    : days[index] === active
                      ? 4
                      : Math.min(band / 2, 2)
                }
              />
            )}
          />
        </AreaChart>
      </div>
      <svg
        style={{ position: "relative" }}
        width="100%"
        height="278"
        role="img"
        aria-label="날짜별 검색 성과, 발행 작업, 세 그룹의 추천 비율. 아래 날짜 선택으로 상세 기록을 확인할 수 있습니다."
        onPointerLeave={() => setHover("")}
      >
        {["작업", "Google AI", "ChatGPT", "별도 질문"].map((t, i) => (
          <text key={t} x={0} y={169 + i * 23}>
            {t}
          </text>
        ))}
        {days.map((d, i) => {
          const w = map.get(d),
            left = 76 + (i + 0.075) * band,
            bw = band * 0.85,
            mid = left + bw / 2;
          return (
            <g key={d}>
              {i % step === 0 && left < width - 35 && (
                <text x={mid} textAnchor="middle" y={265}>
                  {d.slice(5).replace("-", "/")}
                </text>
              )}
              {w && (
                <>
                  <rect
                    x={left}
                    width={bw}
                    y={158}
                    height={12}
                    rx={2}
                    fill={
                      w.historical
                        ? "var(--color-library-navy)"
                        : !recorded(w)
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
                        y={180 + 23 * j}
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
                  height={243}
                  fill={ink}
                  fillOpacity=".07"
                  stroke={ink}
                  rx={4}
                />
              )}
              <rect
                className={w ? s.hit : undefined}
                x={mid - band / 2}
                width={band}
                height={251}
                fill="transparent"
                onPointerEnter={() => setHover(d)}
                onClick={() => {
                  setHover(d);
                  if (w) select(d);
                }}
              />
            </g>
          );
        })}
      </svg>
      <div className={s.readout}>
        {active}　{performanceLabels[metric]}{" "}
        {value == null
          ? "미측정"
          : value.toLocaleString("ko-KR", { maximumFractionDigits: 1 }) +
            (rate ? "%" : "회")}
        　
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
        　<span className={s.red}>■ 신규 포함</span>　■ 보강·점검　◻ 기타 점검　
        /　추천　<span className={s.green}>■ 추천 있음</span>　회색 0건　점선
        미측정
      </small>
    </div>
  );
}
