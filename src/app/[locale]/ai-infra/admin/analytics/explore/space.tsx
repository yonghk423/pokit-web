import { use as register, registerMap } from "echarts/core";
import {
  MapChart,
  GraphChart,
  TreemapChart,
  SankeyChart,
} from "echarts/charts";
import { Chart, type Options } from "../engine";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import atlas from "world-atlas/countries-110m.json";
import {
  alpha2ToNumeric,
  alpha3ToNumeric,
  numericToAlpha2,
} from "i18n-iso-countries";
import { useMemo } from "react";
import type { Pair, View } from "@/lib/analytics/explore";
const earth = atlas as unknown as Topology<{ countries: GeometryCollection }>;
const world = feature(earth, earth.objects.countries);
register([MapChart, GraphChart, TreemapChart, SankeyChart]);
registerMap("earth", {
  type: "FeatureCollection",
  features: world.features.map((f, i) => ({
    ...f,
    properties: { name: String(f.id ?? "unknown-" + i) },
  })),
} as Parameters<typeof registerMap>[1]);
const region = new Intl.DisplayNames("ko", { type: "region" });
const numeric = (s: string) =>
  Number(
    s.length === 2
      ? alpha2ToNumeric(s.toUpperCase())
      : alpha3ToNumeric(s.toUpperCase()),
  );
export function country(s: string) {
  const code = numericToAlpha2(numeric(s));
  return code ? region.of(code) || s : s;
}
export function short(s: string) {
  return s.replace(/^https?:\/\/[^/]+/, "") || "/";
}
export function Space({
  view,
  rows,
  active,
  pick,
}: {
  view: View;
  rows: Pair[];
  active: number;
  pick: (i: number) => void;
}) {
  const options = useMemo<Options>(
    () => (color) => {
      const teal = color("library-focus"),
        hot = color("village-terracotta");
      const palette = [
        "library-pine",
        "library-focus",
        "library-navy",
        "village-leaf",
      ].map(color);
      const peak = Math.max(1, ...rows.map((r) => r.value));
      if (view === "tree") {
        const total = rows.reduce((n, r) => n + r.value, 0);
        return {
          series: [
            {
              type: "treemap",
              roam: false,
              nodeClick: false,
              breadcrumb: { show: false },
              width: "98%",
              height: "96%",
              itemStyle: { gapWidth: 3 },
              data: rows.map((r, row) => ({
                row,
                name:
                  short(r.from) +
                  "\n" +
                  ((100 * r.value) / total).toFixed(1) +
                  "%",
                value: r.value,
                itemStyle: {
                  color: row === active ? hot : palette[row % palette.length],
                },
              })),
            },
          ],
        };
      }
      if (view === "map")
        return {
          series: [
            {
              type: "map",
              map: "earth",
              roam: true,
              scaleLimit: { min: 1, max: 8 },
              itemStyle: {
                areaColor: color("library-cloth"),
                borderColor: color("white"),
              },
              emphasis: {
                label: { show: false },
                itemStyle: { areaColor: hot },
              },
              data: rows.map((r, row) => ({
                name: String(numeric(r.from)),
                value: r.value,
                row,
                itemStyle: {
                  areaColor: row === active ? hot : teal,
                  opacity:
                    row === active ? 1 : 0.3 + 0.7 * Math.sqrt(r.value / peak),
                },
              })),
            },
          ],
        };
      const network = view === "network";
      const nodes = new Map<
        string,
        { name: string; row: number; value: number }
      >();
      function node(name: string, row: number, value: number) {
        const item = nodes.get(name) ?? { name, row, value: 0 };
        item.value += value;
        nodes.set(name, item);
        return name;
      }
      const links = rows
        .filter((r) => r.value > 0)
        .map((r) => {
          const row = rows.indexOf(r);
          return {
            source: node("a" + r.from, row, r.value),
            target: node("b" + r.to, row, r.value),
            value: r.value,
            row,
            lineStyle: {
              color: row === active ? hot : teal,
              opacity: row === active ? 0.9 : 0.28,
              width: row === active ? 3 : 1,
            },
          };
        });
      const largest = Math.max(
        1,
        ...Array.from(nodes.values(), (n) => n.value),
      );
      return {
        series: [
          {
            type: network ? "graph" : "sankey",
            ...(network
              ? {
                  layout: "force",
                  force: {
                    repulsion: 190,
                    edgeLength: 80,
                    layoutAnimation: false,
                  },
                  draggable: true,
                  roam: true,
                }
              : { left: "5%", right: "5%", nodeWidth: 12, nodeGap: 5 }),
            emphasis: { focus: "adjacency" },
            links,
            data: Array.from(nodes.values(), (n) => {
              const page = n.name.startsWith("b");
              const selected =
                (page ? rows[active]?.to : rows[active]?.from) ===
                n.name.slice(1);
              return {
                ...n,
                symbolSize: 10 + 32 * Math.sqrt(n.value / largest),
                itemStyle: {
                  color: page ? hot : teal,
                  borderWidth: selected ? 2 : 0,
                  borderColor: color("ink"),
                },
                label: {
                  show: !network || selected || nodes.size <= 10,
                  position: network ? "bottom" : page ? "left" : "right",
                  color: color("ink"),
                  formatter: () => short(n.name.slice(1)).slice(0, 14),
                },
              };
            }),
          },
        ],
      };
    },
    [view, rows, active],
  );
  if (!rows.some((r) => r.value > 0))
    return <p>이 기간에 표시할 집계가 없어요. 기간을 늘려 보세요.</p>;
  return (
    <Chart
      key={view}
      options={options}
      height={360}
      pick={pick}
      preserveLayout
    />
  );
}
