import { hierarchy, treemap } from "d3-hierarchy";
import {
  forceCenter,
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type SimulationNodeDatum,
} from "d3-force";
import { sankey, sankeyLinkHorizontal } from "d3-sankey";
import { geoEqualEarth, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import atlas from "world-atlas/countries-110m.json";
import {
  alpha2ToNumeric,
  alpha3ToNumeric,
  numericToAlpha2,
} from "i18n-iso-countries";
import { scaleLinear, scaleSqrt } from "d3-scale";
import { sum, max, extent } from "d3-array";
import { useMemo } from "react";
import type { Pair, View } from "@/lib/analytics/explore";
const colors = [
  "library-pine",
  "library-rule",
  "library-focus",
  "village-terracotta",
  "library-navy",
  "village-leaf",
].map((c) => "var(--color-" + c + ")");
const color = (i: number) => colors[i % colors.length];
const earth = atlas as unknown as Topology<{ countries: GeometryCollection }>;
const world = feature(earth, earth.objects.countries);
const path = geoPath(
  geoEqualEarth().fitExtent(
    [
      [6, 5],
      [754, 392],
    ],
    world,
  ),
);
const shapes = world.features.map((f) => ({
  id: Number(f.id),
  d: path(f) ?? "",
  center: path.centroid(f),
}));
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
type Node = SimulationNodeDatum & {
  label: string;
  page: boolean;
  value: number;
};
function network(rows: Pair[]) {
  const nodes: Node[] = [];
  const find = (label: string, page: boolean, value: number) => {
    let n = nodes.find((i) => i.label === label && i.page === page);
    if (!n) {
      n = { label, page, value: 0 };
      nodes.push(n);
    }
    n.value += value;
    return n;
  };
  const links = rows.map((r) => ({
    source: find(r.from, false, r.value),
    target: find(r.to, true, r.value),
    value: r.value,
  }));
  const radius = scaleSqrt([0, max(nodes, (n) => n.value) || 1], [5, 22]);
  forceSimulation(nodes)
    .force("links", forceLink<Node, (typeof links)[number]>(links).distance(77))
    .force("charge", forceManyBody().strength(-135))
    .force("center", forceCenter(380, 195))
    .force("x", forceX<Node>((n) => (n.page ? 470 : 290)).strength(0.19))
    .force("y", forceY(196).strength(0.1))
    .force(
      "collision",
      forceCollide<Node>((n) => radius(n.value) + 11),
    )
    .stop()
    .tick(180);
  const sx = scaleLinear(
    extent(nodes, (n) => n.x!) as [number, number],
    [75, 685],
  );
  const sy = scaleLinear(
    extent(nodes, (n) => n.y!) as [number, number],
    [42, 345],
  );
  for (const n of nodes) {
    n.x = sx(n.x!);
    n.y = sy(n.y!);
  }
  return { nodes, links, radius };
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
  const graph = useMemo(
    () => (view === "network" ? network(rows) : null),
    [view, rows],
  );
  const hit = (i: number) => ({
    onMouseEnter: () => pick(i),
    onClick: () => pick(i),
    style: { cursor: "pointer" },
  });
  const amount = sum(rows, (r) => r.value);
  if (!amount)
    return <p>이 기간에 표시할 집계가 없어요. 기간을 늘려 보세요.</p>;
  const render = () => {
    if (view === "tree") {
      const root = hierarchy<{ value: number; children?: Pair[] }>({
        value: 0,
        children: rows,
      }).sum((d) => d.value);
      const layout = treemap<typeof root.data>()
        .size([760, 398])
        .paddingInner(5)
        .round(true)(root);
      return layout.leaves().map(({ x0, x1, y0, y1 }, i) => {
        const w = x1 - x0,
          h = y1 - y0;
        return (
          <g key={i} {...hit(i)} transform={"translate(" + x0 + "," + y0 + ")"}>
            <rect
              width={w}
              height={h}
              rx={8}
              fill={
                [
                  "var(--color-library-pine)",
                  "var(--color-library-navy)",
                  "var(--color-library-muted)",
                  "var(--color-village-terracotta)",
                ][i % 4]
              }
              stroke={active === i ? "var(--color-brand)" : "none"}
              strokeWidth={6}
            />
            {w > 68 && h > 52 && (
              <text
                x={12}
                y={26}
                fontSize={17}
                fontWeight={700}
                fill="var(--color-white)"
              >
                {short(rows[i].from).slice(0, Math.floor((w - 22) / 17))}
                <tspan x={12} dy={22}>
                  {((rows[i].value / amount) * 100).toFixed(1)}%
                </tspan>
              </text>
            )}
          </g>
        );
      });
    }
    if (view === "map") {
      const size = scaleSqrt([0, max(rows, (r) => r.value) || 1], [3, 24]);
      const codes = rows.map((r) => numeric(r.from));
      return (
        <>
          {shapes.map((s, i) => {
            const index = codes.indexOf(s.id);
            return (
              <path
                key={i}
                d={s.d}
                fill={
                  index < 0
                    ? "var(--color-library-cloth)"
                    : index === active
                      ? color(3)
                      : "var(--color-brand)"
                }
                stroke="var(--color-white)"
                strokeWidth={0.65}
                {...(index >= 0 ? hit(index) : {})}
              />
            );
          })}
          {rows.map((r, i) => {
            const center = shapes.find((s) => s.id === codes[i])?.center;
            return (
              center && (
                <circle
                  key={i}
                  cx={center[0]}
                  cy={center[1]}
                  r={size(r.value)}
                  stroke="var(--color-white)"
                  fill={i === active ? color(3) : color(0)}
                  fillOpacity={0.78}
                  {...hit(i)}
                />
              )
            );
          })}
        </>
      );
    }
    if (graph) {
      const selected = graph.links[active];
      return (
        <>
          {graph.links.map((l, i) => (
            <line
              key={i}
              x1={l.source.x}
              x2={l.target.x}
              y1={l.source.y}
              y2={l.target.y}
              stroke={color(1)}
              strokeWidth={active === i ? 4 : 2}
              opacity={
                l.target === selected?.target || l.source === selected?.source
                  ? 1
                  : 0.2
              }
              {...hit(i)}
            />
          ))}
          {graph.nodes.map((n, i) => {
            const on = n === selected?.source || n === selected?.target;
            return (
              <g
                key={i}
                transform={"translate(" + n.x + "," + n.y + ")"}
                {...hit(
                  graph.links.findIndex(
                    (l) => l.source === n || l.target === n,
                  ),
                )}
              >
                <circle
                  r={graph.radius(n.value)}
                  fill={n.page ? color(3) : color(2)}
                  stroke={on ? color(0) : "var(--color-white)"}
                  strokeWidth={on ? 3 : 1}
                />
                {(on || graph.nodes.length <= 10) && (
                  <text
                    y={graph.radius(n.value) + 15}
                    textAnchor="middle"
                    fontSize={14}
                  >
                    {short(n.label).slice(0, 9)}
                  </text>
                )}
              </g>
            );
          })}
        </>
      );
    }
    const keys = Array.from(
      new Set(rows.flatMap((r) => ["a" + r.from, "b" + r.to])),
    );
    const flow = sankey<{ name: string }, object>()
      .nodeWidth(13)
      .nodePadding(10)
      .extent([
        [160, 8],
        [600, 390],
      ])({
      nodes: keys.map((name) => ({ name })),
      links: rows.map((r) => ({
        source: keys.indexOf("a" + r.from),
        target: keys.indexOf("b" + r.to),
        value: r.value,
      })),
    });
    const ribbon = sankeyLinkHorizontal<{ name: string }, object>();
    return (
      <>
        {flow.links.map((l, i) => (
          <path
            key={i}
            d={ribbon(l) ?? ""}
            fill="none"
            stroke={color(keys.indexOf("a" + rows[i].from))}
            strokeOpacity={active === i ? 0.85 : 0.27}
            strokeWidth={Math.max(1, l.width!)}
            {...hit(i)}
          />
        ))}
        {flow.nodes.map((n, i) => {
          const left = n.depth === 0;
          return (
            <g key={i}>
              <rect
                x={n.x0}
                y={n.y0}
                height={Math.max(1, n.y1! - n.y0!)}
                width={13}
                fill={color(i)}
              />
              <text
                x={left ? 150 : 622}
                y={(n.y0! + n.y1!) / 2 + 5}
                fontSize={14}
                textAnchor={left ? "end" : "start"}
              >
                {short(n.name.slice(1)).slice(0, 10)}
              </text>
            </g>
          );
        })}
      </>
    );
  };
  return (
    <svg viewBox="0 0 760 400" aria-hidden="true">
      {render()}
    </svg>
  );
}
