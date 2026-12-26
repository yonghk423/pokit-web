"use client";

import { memo, useEffect, useRef, useState } from "react";

const paper = "var(--sky-paper, var(--village-cream, var(--color-village-paper)))";
const gold = "var(--sky-honey, var(--color-village-apricot))";
const ink = "currentColor";
const sequence = (n: number) => Array.from({ length: n }, (_, i) => i);
const arc = sequence(19).map((i) => i / 18);
const lines = sequence(14);

// Project a page from its spine (u=0) to its outside edge (u=1).
// The fold follows the held corner, with a small lag across the sheet.
function project(x: number, y: number, z: number) {
  const side = 0.98 * x - 0.198 * z,
    depth = 0.198 * x + 0.98 * z;
  const k = 870 / (870 - depth * 0.81 - y * 0.585);
  return (211 + side * k).toFixed(1) + "," + (119 + (0.585 * depth - 0.81 * y) * k).toFixed(1);
}
function leaf(turn: number, u: number, z: number, offset = 0) {
  const curl = Math.sin(turn * Math.PI);
  const angle = Math.PI * (turn + curl * (0.132 * (1 - u) + (0.055 * z) / 78));
  const r = 126 * u;
  return project(
    r * Math.cos(angle),
    offset + 10 + 11 * Math.sin(Math.PI * u) + u * 4 + Math.sin(angle) * r,
    z,
  );
}
function page(turn: number, icon = false) {
  const edge = (z: number, reverse = false) => arc.map((t) => leaf(turn, reverse ? 1 - t : t, z)).join(" ");
  const outline = "M" + edge(-78) + " " + edge(78, true) + "Z";
  const print = (icon ? [1, 4, 7, 10, 13] : lines)
    .map((i) => {
      const z = -55 + i * 8;
      const end = i === 5 ? 0.56 : i === 13 ? 0.63 : 0.88;
      return "M" + arc.map((t) => leaf(turn, 0.14 + t * (end - 0.14), z)).join(" ");
    })
    .join("");
  return { outline, print };
}
const fullSpreads = [page(0), page(1)];
const iconSpreads = [page(0, true), page(1, true)];

export const Book = memo(function Book({ open, paused, icon = false }: { open: boolean; paused: boolean; icon?: boolean }) {
  const spreads = icon ? iconSpreads : fullSpreads;
  const progress = useRef(0);
  const sheet = useRef<SVGPathElement>(null);
  const print = useRef<SVGPathElement>(null);
  useEffect(() => {
    const goal = open ? 1 : 0;
    if (paused || progress.current === goal) {
      progress.current = goal;
      sheet.current?.removeAttribute("d");
      print.current?.removeAttribute("d");
      return;
    }
    const start = performance.now(),
      initial = progress.current;
    let frame = 0;
    function tick(now: number) {
      const t = Math.max(0, Math.min(1, (now - start) / 1050));
      progress.current = initial + (goal - initial) * (0.5 - 0.5 * Math.cos(Math.PI * t));
      if (t < 1) {
        const paths = page(progress.current, icon);
        sheet.current?.setAttribute("d", paths.outline);
        print.current?.setAttribute("d", paths.print);
        frame = requestAnimationFrame(tick);
      } else {
        sheet.current?.removeAttribute("d");
        print.current?.removeAttribute("d");
      }
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [icon, open, paused]);
  return (
    <svg
      className={icon ? "block h-auto w-20 max-w-full overflow-visible" : "sky-table-object"}
      aria-hidden="true"
      viewBox={icon ? "42 -52 340 260" : "0 0 420 200"}
      fill="none"
      stroke={ink}
      strokeWidth={icon ? 4 : 1.65}
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {!icon && <path fill="url(#books-dots)" stroke="none" d="M9 126 110 69 360 91 399 193 299 199 29 155Z" />}
      {[1, 0].map((i) => {
        const sign = i === 0 ? 1 : -1;
        const face = spreads[i];
        const stack =
          arc.map((u) => leaf(i, u, 78)).join(" ") + " " + arc.map((u) => leaf(i, 1 - u, 78, -12)).join(" ");
        return (
          <g key={i}>
            <path
              fill={ink}
              d={
                "M" +
                [
                  project(0, -4, -85),
                  project(sign * 135, 2, -85),
                  project(sign * 135, 2, 85),
                  project(0, -4, 85),
                ].join(" ") +
                "Z"
              }
            />
            <path fill={paper} d={"M" + stack + "Z"} />
            {[-4, -8, -10].map((h, n) => (
              <path key={n} strokeWidth=".92" d={"M" + arc.map((t) => leaf(i, t, 78, h)).join(" ")} />
            ))}
            <path d={face.outline} fill={paper} strokeWidth={icon ? 5 : 2.35} />
            <path d={face.print} strokeWidth={icon ? 3 : 1.18} />
            <path d={"M" + leaf(i, 0.49, 68) + " " + leaf(i, 0.56, 68)} />
          </g>
        );
      })}
      <path
        d={
          "M" +
          [
            leaf(1, 0.14, 76, -7),
            leaf(1, 0.25, 76, -7),
            project(-35, 1, 116),
            project(-28, 1, 111),
            project(-21, 1, 118),
          ].join(" ") +
          "Z"
        }
        fill={icon ? "var(--color-village-apricot)" : gold}
      />
      <path ref={sheet} fill={paper} strokeWidth={icon ? 5 : 2} />
      <path ref={print} strokeWidth={icon ? 3 : 1.12} />
    </svg>
  );
});

// Use the same page projection as the reading table, with fewer lines at icon size.
export function BookLoading({ label, className }: { label?: string; className?: string }) {
  const [turn, setTurn] = useState<boolean | null>(null);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number | undefined;
    function update() {
      window.clearInterval(timer);
      if (reduce.matches) {
        setTurn(null);
        return;
      }
      setTurn(true);
      timer = window.setInterval(() => setTurn(value => !value), 1750);
    }
    update();
    reduce.addEventListener("change", update);
    return () => {
      window.clearInterval(timer);
      reduce.removeEventListener("change", update);
    };
  }, []);
  return (
    <div className={className} data-book-loading="" role={label ? "status" : undefined} aria-hidden={!label || undefined}>
      {label && <span className="sr-only">{label}</span>}
      <span className="flex justify-center text-village-ink">
        <Book open={!!turn} paused={turn === null} icon />
      </span>
    </div>
  );
}
