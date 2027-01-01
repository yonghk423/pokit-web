import { Comparison } from "../engine";
import { useMemo } from "react";
import type { Point } from "@/lib/analytics/model";
import { spikes, type Exploration } from "@/lib/analytics/explore";
import { PillButton } from "@/components/pill-button";
const ink = "var(--color-ink)";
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
  const { days, points, view } = data;
  const current = useMemo(() => points.slice(days), [points, days]),
    old = useMemo(() => points.slice(0, days), [points, days]);
  const peak = Math.max(1, ...points.map((p) => p.value ?? 0));
  const marks = useMemo(
    () => spikes(points).filter((p) => p.date >= data.start),
    [points, data.start],
  );
  const index = current.findIndex((p) => p.date === focus);
  const day = index < 0 ? days - 1 : index;
  const offset = (new Date(data.start).getUTCDay() + 6) % 7;
  const size = Math.min(46, 660 / Math.ceil((days + offset) / 7));
  if (!days || points.length !== days * 2)
    return <p>이 기간에 비교할 일별 자료가 없어요.</p>;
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
          {current[day].date}　
          <span style={{ color: "var(--value)" }}>
            {current[day].value?.toLocaleString() ?? "—"}
            {data.source === "search" ? "회" : "명"}
          </span>
        </strong>
        <small>
          직전 {old[day].date}　
          <span style={{ color: "var(--comparison)" }}>
            {old[day].value?.toLocaleString() ?? "—"}
          </span>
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
                  fill={p.value === null ? "var(--rule)" : "var(--current)"}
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
        <div
          style={{ height: 310 }}
          role="group"
          aria-label="일별 추세와 직전 기간 비교"
        >
          <Comparison
            key={data.start + data.end}
            current={current}
            previous={old}
            marks={marks}
            pick={(i) => choose(current[i].date)}
            zoom={zoom}
          />
        </div>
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
              {m.date.slice(5)}　{m.value}
            </PillButton>
          ))}
        </div>
      )}
    </>
  );
}
