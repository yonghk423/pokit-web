import { PillButton } from "@/components/pill-button";
import { ResponsiveContainer, Sankey, Treemap } from "recharts";
import { useState, useRef } from "react";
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
const teal = "var(--color-library-focus)",
  hot = "var(--color-village-terracotta)";
const shapes = world.features.map(({ id, geometry }) => {
  const polygons =
    geometry.type === "Polygon"
      ? [geometry.coordinates]
      : geometry.type === "MultiPolygon"
        ? geometry.coordinates
        : [];
  const d = polygons
    .flat()
    .map(
      (r) =>
        "M" +
        r
          .map(
            ([lon, lat]) =>
              (360 + lon * 2).toFixed(2) + "," + (180 - lat * 2).toFixed(2),
          )
          .join("L") +
        "Z",
    )
    .join("");
  return { id: Number(id), d };
});
function graph(rows: Pair[]) {
  const nodes: { name: string; page: boolean; row: number; amount: number }[] =
    [];
  function add(name: string, page: boolean, row: number, value: number) {
    let i = nodes.findIndex((n) => n.name === name && n.page === page);
    if (i < 0) i = nodes.push({ name, page, row, amount: 0 }) - 1;
    nodes[i].amount += value;
    return i;
  }
  const links = rows.flatMap(({ from, to, value }, row) =>
    value > 0
      ? [
          {
            source: add(from, false, row, value),
            target: add(to, true, row, value),
            value,
            row,
          },
        ]
      : [],
  );
  return { nodes, links };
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
  const data = useMemo(() => graph(rows), [rows]);
  const peak = Math.max(1, ...rows.map((r) => r.value));
  const hit = (i: number) => ({
    onMouseEnter: () => pick(i),
    onClick: () => pick(i),
    style: { cursor: "pointer" },
  });
  if (!data.links.length)
    return <p>이 기간에 표시할 집계가 없어요. 기간을 늘려 보세요.</p>;
  if (view === "tree") {
    const total = rows.reduce((sum, r) => sum + r.value, 0);
    return (
      <ResponsiveContainer width="100%" height={360}>
        <Treemap
          data={rows}
          dataKey="value"
          isAnimationActive={false}
          content={({ x, y, width, height, index, depth }) => {
            if (!depth) return <g />;
            const r = rows[index];
            return (
              <g {...hit(index)}>
                <title>
                  {short(r.from)} · {r.value}
                </title>
                <rect
                  x={x}
                  y={y}
                  width={width}
                  height={height}
                  stroke="var(--color-paper)"
                  strokeWidth={3}
                  fill={active === index ? hot : teal}
                  fillOpacity={
                    active === index ? 1 : 0.72 + (0.28 * r.value) / peak
                  }
                />
                {width > 54 && height > 46 && (
                  <text
                    x={x + 8}
                    y={y + 20}
                    fontSize={12}
                    fill="var(--color-white)"
                  >
                    {short(r.from).slice(0, Math.floor((width - 14) / 12))}
                    <tspan x={x + 8} dy={18}>
                      {((r.value / total) * 100).toFixed(1)}%
                    </tspan>
                  </text>
                )}
              </g>
            );
          }}
        />
      </ResponsiveContainer>
    );
  }
  if (view === "flow")
    return (
      <ResponsiveContainer
        width="100%"
        height={Math.max(360, data.nodes.length * 14)}
      >
        <Sankey
          data={data}
          nodePadding={8}
          nodeWidth={12}
          margin={{ top: 8, bottom: 8, left: 5, right: 5 }}
          link={({
            sourceX,
            sourceY,
            targetX,
            targetY,
            sourceControlX,
            targetControlX,
            linkWidth,
            index,
          }) => {
            const row = data.links[index].row;
            return (
              <path
                {...hit(row)}
                d={`M${sourceX},${sourceY} C${sourceControlX},${sourceY} ${targetControlX},${targetY} ${targetX},${targetY}`}
                fill="none"
                stroke={row === active ? hot : teal}
                strokeWidth={Math.max(1, linkWidth)}
                opacity={row === active ? 0.8 : 0.25}
              />
            );
          }}
          node={({ x, y, width, height, index }) => {
            const n = data.nodes[index];
            return (
              <g {...hit(n.row)}>
                <rect
                  x={x}
                  y={y}
                  width={width}
                  height={height}
                  fill={n.page ? hot : teal}
                />
                <text
                  x={n.page ? x - 4 : x + width + 4}
                  y={y + height / 2 + 4}
                  textAnchor={n.page ? "end" : "start"}
                  fill="var(--color-ink)"
                  fontSize={11}
                >
                  {short(n.name).slice(0, 11)}
                </text>
              </g>
            );
          }}
        />
      </ResponsiveContainer>
    );
  return (
    <Spatial
      key={view + JSON.stringify(rows)}
      rows={rows}
      active={active}
      pick={pick}
      map={view === "map"}
      data={data}
    />
  );
}

type XY = { x: number; y: number };
function Spatial({
  rows,
  active,
  pick,
  map,
  data,
}: {
  rows: Pair[];
  active: number;
  pick: (i: number) => void;
  map: boolean;
  data: ReturnType<typeof graph>;
}) {
  const [camera, setCamera] = useState({ x: 0, y: 0, scale: 1 });
  const [moves, move] = useState<Record<number, XY>>({});
  const drag = useRef<{ i: number; start: XY; origin: XY } | null>(null);
  const point = (e: React.PointerEvent<SVGSVGElement>) =>
    new DOMPoint(e.clientX, e.clientY).matrixTransform(
      e.currentTarget.getScreenCTM()!.inverse(),
    );
  const peak = Math.max(1, ...rows.map((r) => r.value));
  const codes = rows.map((r) => numeric(r.from));
  const { nodes, links } = data;
  const maxNode = Math.max(1, ...nodes.map((n) => n.amount));
  const positions = nodes.map((n, i) => {
    const group = nodes.filter((other) => other.page === n.page);
    const angle = Math.PI * ((group.indexOf(n) + 0.5) / group.length - 0.5);
    return (
      moves[i] ?? {
        x: 360 + (n.page ? 1 : -1) * (90 + 170 * Math.cos(angle)),
        y: 172 + 145 * Math.sin(angle),
      }
    );
  });
  const resize = (factor: number) =>
    setCamera((c) => {
      const scale = Math.max(1, Math.min(8, c.scale * factor));
      return {
        scale,
        x: scale === 1 ? 0 : 360 - ((360 - c.x) * scale) / c.scale,
        y: scale === 1 ? 0 : 180 - ((180 - c.y) * scale) / c.scale,
      };
    });
  const hit = (i: number) => ({
    onMouseEnter: () => {
      if (!drag.current) pick(i);
    },
    onClick: () => pick(i),
    style: { cursor: "pointer" },
  });
  return (
    <>
      <svg
        viewBox="0 0 720 360"
        style={{ touchAction: camera.scale > 1 ? "none" : "pan-y" }}
        aria-label={map ? "국가별 집계" : "검색어와 페이지 연결"}
        onPointerDown={(e) => {
          const i = Number(
            (e.target as SVGElement)
              .closest("[data-node]")
              ?.getAttribute("data-node") ?? -1,
          );
          if (i < 0 && camera.scale === 1) return;
          drag.current = {
            i,
            start: point(e),
            origin: i < 0 ? camera : positions[i],
          };
          (e.target as SVGElement).setPointerCapture(e.pointerId);
        }}
        onLostPointerCapture={() => (drag.current = null)}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const p = point(e),
            dx = p.x - d.start.x,
            dy = p.y - d.start.y;
          if (d.i < 0)
            setCamera({ ...camera, x: d.origin.x + dx, y: d.origin.y + dy });
          else
            move({
              ...moves,
              [d.i]: {
                x: d.origin.x + dx / camera.scale,
                y: d.origin.y + dy / camera.scale,
              },
            });
        }}
      >
        <g
          transform={`translate(${camera.x} ${camera.y}) scale(${camera.scale})`}
        >
          {map ? (
            shapes.map(({ d, id }, k) => {
              const i = codes.indexOf(id);
              return (
                <path
                  key={k}
                  d={d}
                  fillRule="evenodd"
                  fill={
                    i < 0
                      ? "var(--color-library-cloth)"
                      : i === active
                        ? hot
                        : teal
                  }
                  opacity={
                    i < 0 || i === active
                      ? 1
                      : 0.3 + 0.7 * Math.sqrt(rows[i].value / peak)
                  }
                  stroke="var(--color-white)"
                  strokeWidth={0.55}
                  {...(i >= 0 ? hit(i) : {})}
                />
              );
            })
          ) : (
            <>
              {links.map(({ source, target, row }) => (
                <line
                  key={row}
                  {...hit(row)}
                  x1={positions[source].x}
                  y1={positions[source].y}
                  x2={positions[target].x}
                  y2={positions[target].y}
                  stroke={active === row ? hot : teal}
                  strokeWidth={active === row ? 4 : 2}
                  opacity={active === row ? 1 : 0.4}
                />
              ))}
              {nodes.map((n, i) => {
                const pos = positions[i],
                  selected =
                    (n.page ? rows[active]?.to : rows[active]?.from) === n.name;
                const radius = 5 + 14 * Math.sqrt(n.amount / maxNode);
                return (
                  <g
                    key={i}
                    data-node={i}
                    {...hit(n.row)}
                    transform={`translate(${pos.x},${pos.y})`}
                  >
                    <circle
                      r={radius}
                      fill={n.page ? hot : teal}
                      stroke={
                        selected ? "var(--color-ink)" : "var(--color-paper)"
                      }
                      strokeWidth={2}
                    />
                    {(selected || nodes.length <= 10) && (
                      <text
                        y={radius + 14}
                        fontSize={14}
                        fill="var(--color-ink)"
                        textAnchor="middle"
                      >
                        {short(n.name).slice(0, 12)}
                      </text>
                    )}
                  </g>
                );
              })}
            </>
          )}
        </g>
      </svg>
      <div className="flex gap-2">
        <PillButton disabled={camera.scale <= 1} onClick={() => resize(0.5)}>
          축소
        </PillButton>
        <PillButton disabled={camera.scale >= 8} onClick={() => resize(2)}>
          확대
        </PillButton>
      </div>
    </>
  );
}
