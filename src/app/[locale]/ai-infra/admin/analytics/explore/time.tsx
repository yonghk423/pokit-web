import { useEffect, useEffectEvent, useRef, useId } from "react";
import { scaleLinear } from "d3-scale";
import { brushX, type D3BrushEvent } from "d3-brush";
import { select } from "d3-selection";
import { area, line, curveMonotoneX } from "d3-shape";
import { max } from "d3-array";
import type { Point } from "@/lib/analytics/model";
import { spikes, type Exploration } from "@/lib/analytics/explore";
import { PillButton } from "@/components/pill-button";
const ink = "var(--color-ink)",
  teal = "var(--color-library-focus)",
  gold = "var(--color-village-terracotta)";
export function Time({
  data,
  focus,
  choose,
  zoom,
}: {
  data: Exploration;
  focus: string;
  choose: (day: string) => void;
  zoom: (start: string, end: string) => void;
}) {
  const id = useId(),
    brush = useRef<SVGGElement>(null);
  const { days, points, view } = data;
  const current = points.slice(days),
    old = points.slice(0, days);
  const peak = max(points, (p) => p.value ?? 0) || 1;
  const x = scaleLinear([0, days - 1], [58, 734]),
    y = scaleLinear([0, peak], [240, 26]).nice();
  const path = line<Point>()
    .defined((p) => p.value !== null)
    .x((_, i) => x(i))
    .y((p) => y(p.value!))
    .curve(curveMonotoneX);
  const fill = area<Point>()
    .defined((p) => p.value !== null)
    .x((_, i) => x(i))
    .y0(240)
    .y1((p) => y(p.value!))
    .curve(curveMonotoneX);
  const marks = spikes(points).filter((p) => p.date >= data.start);
  const index = current.findIndex((p) => p.date === focus);
  const day = index < 0 ? days - 1 : index;
  const offset = (new Date(data.start).getUTCDay() + 6) % 7;
  const size = Math.min(46, 660 / Math.ceil((days + offset) / 7));
  const selectRange = useEffectEvent((a: number, b: number) => {
    const i = Math.round(x.invert(a)),
      j = Math.round(x.invert(b));
    if (i !== 0 || j !== days - 1) zoom(current[i].date, current[j].date);
  });
  useEffect(() => {
    if (!brush.current || days < 2) return;
    const node = select(brush.current);
    const b = brushX()
      .extent([
        [58, 298],
        [734, 344],
      ])
      .on("end", (e: D3BrushEvent<unknown>) => {
        if (!e.sourceEvent || !e.selection) return;
        const [a, b] = e.selection as number[];
        selectRange(a, b);
      });
    node.call(b);
    return () => {
      node.on(".brush", null);
      node.selectAll("*").remove();
    };
  }, [days, view, data.start, data.end]);
  const item = (p: Point, i: number) => ({
    onClick: () => choose(p.date),
    onMouseEnter: () => choose(p.date),
    onFocus: () => choose(p.date),
    tabIndex: 0,
    role: "button",
    "aria-label": p.date + " " + (p.value ?? "자료 없음"),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") choose(current[i].date);
    },
  });
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <strong>
          {current[day].date}　{current[day].value?.toLocaleString() ?? "—"}
          {data.source === "search" ? "회" : "명"}
        </strong>
        <small>
          직전 {old[day].date}　{old[day].value?.toLocaleString() ?? "—"}
        </small>
        <PillButton onClick={() => zoom(current[day].date, current[day].date)}>
          이날 상세 보기
        </PillButton>
      </div>
      {view === "calendar" ? (
        <svg
          viewBox={
            "0 0 " +
            Math.max(335, 76 + Math.ceil((days + offset) / 7) * size) +
            " 388"
          }
          style={{ maxHeight: 380 }}
          aria-label="월요일부터 일요일까지 주별 활동"
          role="group"
        >
          {Array.from("월화수목금토일").map((t, i) => (
            <text key={t} x={22} y={62 + i * size} fontSize={17}>
              {t}
            </text>
          ))}
          {current.map((p, i) => {
            const n = i + offset,
              l =
                Math.max(
                  58,
                  166 - (Math.ceil((days + offset) / 7) * size) / 2,
                ) +
                Math.floor(n / 7) * size,
              t = 34 + (n % 7) * size;
            return (
              <g key={p.date} {...item(p, i)}>
                {(n % 7 === 0 || i === 0) && (
                  <text x={l} y={22} fontSize={14}>
                    {p.date.slice(5)}
                  </text>
                )}
                <rect
                  x={l}
                  y={t}
                  width={size - 4}
                  height={size - 4}
                  rx={6}
                  fill={p.value === null ? "var(--color-paper)" : teal}
                  fillOpacity={
                    p.value == null
                      ? 1
                      : 0.12 + 0.88 * Math.sqrt(p.value / peak)
                  }
                  stroke={day === i ? ink : "none"}
                  strokeWidth={3}
                />
              </g>
            );
          })}
        </svg>
      ) : (
        <svg
          viewBox="0 0 760 358"
          role="group"
          aria-label="일별 추세와 직전 기간 비교"
        >
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop stopColor={teal} stopOpacity=".35" />
              <stop offset="100%" stopColor={teal} stopOpacity=".02" />
            </linearGradient>
          </defs>
          {y.ticks(4).map((v) => (
            <g key={v}>
              <path stroke="var(--edge)" d={"M58," + y(v) + "H734"} />
              <text x={50} y={y(v) + 5} textAnchor="end" fontSize={15}>
                {Intl.NumberFormat("en", { notation: "compact" }).format(v)}
              </text>
            </g>
          ))}
          <path fill={"url(#" + id + ")"} d={fill(current) ?? ""} />
          {[old, current].map((a, k) => (
            <g key={k} fill={k ? teal : ink} opacity={k ? 1 : 0.45}>
              <path
                fill="none"
                stroke={k ? teal : ink}
                strokeWidth={k ? 3 : 2}
                strokeDasharray={k ? "" : "6 5"}
                d={path(a) ?? ""}
              />
              {a.map(
                (p, i) =>
                  p.value !== null && (
                    <circle
                      key={i}
                      cx={x(i)}
                      cy={y(p.value)}
                      r={day === i ? 6 : days > 32 ? 1.7 : 3}
                    />
                  ),
              )}
            </g>
          ))}
          <path stroke={ink} opacity={0.5} d={"M" + x(day) + " 15V242"} />
          {current.map((p, i) => (
            <g key={i} {...item(p, i)}>
              {marks.some((m) => m.date === p.date) && (
                <circle
                  cx={x(i)}
                  cy={y(p.value!)}
                  r={data.highlight === p.date ? 10 : 6}
                  stroke="var(--color-white)"
                  strokeWidth={2}
                  fill={gold}
                />
              )}
              {(i === 0 ||
                i === days - 1 ||
                (i === Math.floor(days / 2) && days > 3)) && (
                <text x={x(i)} y={269} fontSize={16} textAnchor="middle">
                  {p.date.slice(5)}
                </text>
              )}
              <rect
                x={x(i) - 338 / Math.max(1, days - 1)}
                width={676 / Math.max(1, days - 1)}
                height={244}
                fill="transparent"
              />
            </g>
          ))}
          {days > 1 && (
            <>
              <rect
                x={58}
                y={298}
                width={676}
                height={46}
                rx={6}
                fill="var(--color-library-cloth)"
              />
              <path
                transform="translate(0 295) scale(1 .18)"
                d={fill(current) ?? ""}
                fill={teal}
              />
              <g ref={brush} />
            </>
          )}
        </svg>
      )}
      <small>
        {view === "calendar"
          ? "진한 색일수록 활동이 많아요. 회색은 자료 없음."
          : "실선은 현재, 점선은 직전 기간이에요. 아래 띠를 드래그하면 해당 기간을 확대해요."}{" "}
        빈 값은 집계에서 빠진 날이에요.
      </small>
      {marks.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <small>
            급증 · 직전 최대 7일 평균보다 30% 이상, 표준편차 2배 이상 증가
          </small>
          {marks.map((m) => (
            <PillButton
              key={m.date}
              onClick={() => {
                choose(m.date);
                zoom(m.date, m.date);
              }}
            >
              {data.highlight === m.date ? "AI 주목 · " : ""}
              {m.date.slice(5)}　{m.value}
            </PillButton>
          ))}
        </div>
      )}
    </>
  );
}
