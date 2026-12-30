"use client";
import { useEffect, useEffectEvent, useRef } from "react";
import {
  init,
  use as register,
  type EChartsCoreOption,
  type ECharts,
} from "echarts/core";
import { LineChart, BarChart, ScatterChart } from "echarts/charts";
import {
  GridComponent,
  TooltipComponent,
  DataZoomSliderComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";

register([
  CanvasRenderer,
  LineChart,
  BarChart,
  ScatterChart,
  GridComponent,
  TooltipComponent,
  DataZoomSliderComponent,
]);
type Palette = (token: string) => string;
export type Options = (color: Palette) => EChartsCoreOption;
export function Chart({
  options,
  height,
  className,
  label,
  pick,
  zoom,
  axis,
  preserveLayout = false,
  leave,
}: {
  options: Options;
  height?: number;
  className?: string;
  label?: string;
  pick?: (i: number) => void;
  zoom?: (start: number, end: number) => void;
  axis?: boolean;
  preserveLayout?: boolean;
  leave?: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const instance = useRef<ECharts | null>(null);
  const select = useEffectEvent((i: number) => {
    if (i >= 0) pick?.(i);
  });
  const range = useEffectEvent((a: number, b: number) => zoom?.(a, b));
  const clear = useEffectEvent(() => leave?.());
  const render = useEffectEvent(() => {
    const chart = instance.current;
    if (!chart || !root.current) return;
    const style = getComputedStyle(root.current);
    const color: Palette = (name) =>
      style.getPropertyValue("--color-" + name).trim() || style.color;
    chart.setOption(
      {
        animation: false,
        textStyle: { color: color("ink") },
        ...options(color),
      },
      { notMerge: !preserveLayout },
    );
  });
  useEffect(() => {
    const node = root.current!;
    const observer = new ResizeObserver(() => {
      if (!node.clientWidth || !node.clientHeight) return;
      if (instance.current) {
        instance.current.resize();
        return;
      }
      const chart = init(node);
      instance.current = chart;
      chart.on("globalout", clear);
      chart.on("datazoom", (e) => {
        const z = e as { start: number; end: number };
        range(z.start, z.end);
      });
      if (axis) {
        const cursor = ({
          offsetX,
          offsetY,
        }: {
          offsetX: number;
          offsetY: number;
        }) => {
          if (chart.containPixel("grid", [offsetX, offsetY]))
            select(
              Math.round(
                chart.convertFromPixel({ xAxisIndex: 0 }, offsetX) as number,
              ),
            );
        };
        chart.getZr().on("mousemove", cursor).on("click", cursor);
      } else {
        const hit = (e: unknown) => {
          const { data } = e as { data?: { row?: number } };
          if (data?.row != null) select(data.row);
        };
        chart.on("mouseover", hit).on("click", hit);
      }
      render();
    });
    observer.observe(node);
    return () => {
      observer.disconnect();
      instance.current?.dispose();
      instance.current = null;
    };
  }, [axis]);
  useEffect(() => {
    render();
  }, [options]);
  return (
    <div
      ref={root}
      className={className}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={!label}
      style={{ height, minWidth: 0 }}
    />
  );
}
