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
  const points = icon ? iconArc : arc;
  const edge = (z: number, reverse = false) => points.map((t) => leaf(turn, reverse ? 1 - t : t, z)).join(" ");
  const outline = "M" + edge(-78) + " " + edge(78, true) + "Z";
  const print = (icon ? [1, 4, 7, 10, 13] : lines)
    .map((i) => {
      const z = -55 + i * 8;
      const end = i === 5 ? 0.56 : i === 13 ? 0.63 : 0.88;
      return "M" + points.map((t) => leaf(turn, 0.14 + t * (end - 0.14), z)).join(" ");
    })
    .join("");
  return { outline, print };
}
const iconArc = sequence(7).map(i => i / 6);
const fullSpreads = [page(0), page(1)];
const iconSpreads = [page(0, true), page(1, true)];

// CSS starts at first paint. Browsers without CSS path interpolation use SVG animation.
const turnFrames = sequence(9).map(i => page((1 - Math.cos(Math.PI * i / 8)) / 2, true));
const turnOutline = turnFrames.map(frame => frame.outline).join(";");
const turnPrint = turnFrames.map(frame => frame.print).join(";");

const turnStyles = `
  @supports (d: path("M0 0")) {
    @keyframes daylight-sheet {
      ${turnFrames.map(({ outline }, i) => `${i * 12.5}% { d: path("${outline}"); }`).join("")}
    }
    @keyframes daylight-print {
      ${turnFrames.map(({ print }, i) => `${i * 12.5}% { d: path("${print}"); }`).join("")}
    }
    .daylight-turn > path:first-of-type { animation: daylight-sheet 1s linear -0.25s infinite; }
    .daylight-turn > path:last-of-type { animation: daylight-print 1s linear -0.25s infinite; }
  }
`;

export const Book = memo(function Book({ open, paused, icon = false }: { open: boolean; paused: boolean; icon?: boolean }) {
  const spreads = icon ? iconSpreads : fullSpreads;
  const progress = useRef(0);
  const sheet = useRef<SVGPathElement>(null);
  const print = useRef<SVGPathElement>(null);
  useEffect(() => {
    if (icon) return;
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
      {icon ? (
        <g className="daylight-turn motion-reduce:hidden">
          <path fill={paper} strokeWidth={5}>
            <animate attributeName="d" values={turnOutline} dur="1s" repeatCount="indefinite" />
          </path>
          <path strokeWidth={3}>
            <animate attributeName="d" values={turnPrint} dur="1s" repeatCount="indefinite" />
          </path>
        </g>
      ) : (
        <>
          <path ref={sheet} fill={paper} strokeWidth={2} />
          <path ref={print} strokeWidth={1.12} />
        </>
      )}
    </svg>
  );
});

// These are stage estimates, not byte counts. Never hold up the page for the meter.
type LoadingPhase = "route" | "content" | "layout";
const meterStyles = `
  @property --daylight-book-percent {
    syntax: "<integer>";
    inherits: true;
    initial-value: 12;
  }
  [data-book-loading="fullscreen"] .daylight-loader {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: min(206px, 80%);
    color: var(--color-village-ink);
    --daylight-book-percent: 12;
  }
  .daylight-loader > svg:first-child { width: 96px; }
  .daylight-loader[data-phase="content"] { --daylight-book-percent: 80; }
  .daylight-loader[data-phase="layout"] { --daylight-book-percent: 96; }
  .daylight-meter { width: 100%; height: 6px; margin-top: 26px; }
  .daylight-meter > path:first-child {
    clip-path: inset(0 calc(100% - var(--daylight-book-percent) * 1%) 0 0);
  }
  .daylight-percent {
    margin-top: 10px;
    font: 500 12px/16px -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", system-ui, sans-serif;
    font-variant-numeric: tabular-nums;
    letter-spacing: .2px;
    /* WebKit interpolates fractional values. calc() rounds them for the CSS counter. */
    counter-reset: daylight-progress calc(var(--daylight-book-percent));
  }
  .daylight-percent::after { content: counter(daylight-progress) "%"; }
  @media (prefers-reduced-motion: no-preference) {
    .daylight-loader { transition: --daylight-book-percent 180ms ease-out; }
    .daylight-loader[data-phase="content"] { transition-duration: 900ms; }
    @starting-style {
      .daylight-loader[data-phase] { --daylight-book-percent: 12; }
    }
  }
`;
const track = "M1 1.2Q133 .7 279 1.15l-.2 3.65Q145 5.3 1.2 4.8Z";

export function BookLoading({ label, className, fullscreen = false, phase = "route" }: {
  label?: string;
  className?: string;
  fullscreen?: boolean;
  phase?: LoadingPhase;
}) {
  return (
    <div
      className={fullscreen ? "fixed inset-0 z-[100] grid place-items-center bg-village-paper [@media(scripting:none)]:hidden" : className}
      data-book-loading={fullscreen ? "fullscreen" : ""}
      role={label ? "status" : undefined}
      aria-hidden={!label || undefined}
    >
      <style href="daylight-book-turn" precedence="default">{turnStyles}</style>
      {fullscreen && <style href="daylight-book-meter" precedence="default">{meterStyles}</style>}
      {label && <span className="sr-only">{label}</span>}
      <span className={fullscreen ? "daylight-loader" : "flex justify-center text-village-ink"}
        data-phase={fullscreen ? phase : undefined} aria-hidden="true">
        <Book open={false} paused icon />
        {fullscreen && <>
          <svg className="daylight-meter" viewBox="0 0 280 6" preserveAspectRatio="none" fill="none">
            <path d={track} fill="currentColor" />
            <path d={track} stroke="currentColor" strokeWidth=".65" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>
          <span className="daylight-percent" />
        </>}
      </span>
    </div>
  );
}

// Let the final responsive layout request its fonts before uncovering it.
export function useBookLoading(pending: boolean) {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (pending || settled) return;
    let cancelled = false;
    let frame = requestAnimationFrame(() => {
      document.fonts.ready.then(() => {
        if (!cancelled) frame = requestAnimationFrame(() => setSettled(true));
      });
    });
    const timeout = window.setTimeout(() => setSettled(true), 1000);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(timeout);
    };
  }, [pending, settled]);
  return pending || !settled;
}
