"use client";
import {
  Area,
  Bar,
  Brush,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Point } from "@/lib/analytics/model";

export function Comparison({
  current,
  previous,
  mini = false,
  bars = false,
  pick,
  leave,
  zoom,
  marks = [],
}: {
  current: Point[];
  previous: Point[];
  mini?: boolean;
  bars?: boolean;
  pick?: (index: number) => void;
  leave?: () => void;
  zoom?: (start: string, end: string) => void;
  marks?: Point[];
}) {
  const data = current.map((p, i) => ({
    ...p,
    previous: previous[i]?.value ?? null,
  }));
  const color = zoom ? "var(--color-library-focus)" : "var(--color-green)";
  const select = (state: { activeTooltipIndex?: string | number | null }) => {
    if (
      state.activeTooltipIndex != null &&
      current[Number(state.activeTooltipIndex)]
    )
      pick?.(Number(state.activeTooltipIndex));
  };
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart
        data={data}
        margin={{ top: 10, right: zoom ? 20 : 8, bottom: 6, left: 8 }}
        accessibilityLayer={!mini}
        onMouseMove={select}
        onClick={select}
        onMouseLeave={leave}
      >
        {!mini && (
          <CartesianGrid
            vertical={false}
            stroke="var(--color-library-rule)"
            strokeOpacity={0.5}
          />
        )}
        <XAxis
          hide={!zoom}
          dataKey="date"
          tickFormatter={(v) => String(v).slice(5)}
          tick={{ fontSize: 11 }}
          minTickGap={25}
        />
        <YAxis hide={!zoom} width={42} tick={{ fontSize: 11 }} />
        {!mini && (
          <Tooltip
            content={() => null}
            isAnimationActive={false}
            cursor={{ stroke: color, strokeDasharray: "3 4", fillOpacity: 0.1 }}
          />
        )}
        {bars ? (
          <>
            {!mini && (
              <Bar
                dataKey="previous"
                fill={color}
                fillOpacity={0.38}
                maxBarSize={24}
                isAnimationActive={false}
              />
            )}
            <Bar
              dataKey="value"
              fill={color}
              maxBarSize={24}
              isAnimationActive={false}
            />
          </>
        ) : (
          <>
            {!mini && (
              <Line
                dataKey="previous"
                stroke={zoom ? "var(--color-ink)" : color}
                strokeOpacity={0.48}
                strokeDasharray="5 5"
                type="monotone"
                dot={false}
                isAnimationActive={false}
              />
            )}
            <Area
              dataKey="value"
              stroke={color}
              strokeWidth={2}
              fill={color}
              fillOpacity={0.13}
              dot={
                mini && data.length > 7
                  ? false
                  : { r: mini ? 1.8 : 2.5, fill: color }
              }
              activeDot={!mini}
              type="monotone"
              isAnimationActive={false}
            />
          </>
        )}
        {marks.map(
          (p) =>
            p.value != null && (
              <ReferenceDot
                key={p.date}
                x={p.date}
                y={p.value}
                r={5}
                fill="var(--color-village-terracotta)"
              />
            ),
        )}
        {zoom && current.length > 1 && (
          <Brush
            dataKey="date"
            height={30}
            stroke={color}
            fill="var(--color-paper)"
            tickFormatter={(v) => String(v).slice(5)}
            onDragEnd={({ startIndex, endIndex }) => {
              if (
                startIndex != null &&
                endIndex != null &&
                (startIndex > 0 || endIndex < current.length - 1)
              )
                zoom(current[startIndex].date, current[endIndex].date);
            }}
          />
        )}
      </ComposedChart>
    </ResponsiveContainer>
  );
}
