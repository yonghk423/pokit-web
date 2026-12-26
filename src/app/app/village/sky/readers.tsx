import readers from "@/assets/daylight/village/readers.webp";

// Daylight's character numbers. Coordinates mark the centre, top and floor
// in the first pose. The second row shares the same registration.
const portraits = {
  1: [235, 54, 485],
  2: [595, 54, 485],
  3: [954, 4, 486],
  5: [1334, 0, 482],
} as const;

type ReaderProps = {
  person: keyof typeof portraits;
  x: number;
  floor: number;
  height: number;
};

export function Reader({ person, x, floor, height }: ReaderProps) {
  const [centre, top, bottom] = portraits[person];
  const width = (height * 288) / (bottom - top);
  const seated = person === 1 || person === 2;
  return (
    <g
      data-person={person}
      transform={`translate(${x} ${floor}) scale(${person === 2 ? -1 : 1} 1)`}
    >
      <ellipse
        cy="-1"
        rx={width * (seated ? 0.51 : 0.33)}
        ry={height * 0.026}
        fill="currentColor"
        stroke="none"
        opacity=".14"
      />
      <svg
        x={-width / 2}
        y={-height}
        width={width}
        height={height}
        viewBox={`${centre - 144} ${top} 288 ${bottom - top}`}
        overflow="hidden"
      >
        <image
          className="reader-pose"
          href={readers.src}
          width={readers.width}
          height={readers.height}
        />
      </svg>
    </g>
  );
}

export function CafeReaders() {
  return (
    <>
      <Reader person={1} x={-51} floor={0} height={110} />
      <Reader person={2} x={51} floor={0} height={108} />
      <g strokeWidth="1.5" fill="var(--sky-paper)">
        <path d="M0 -46V-4M-13 -3Q0 -9 13 -3ZM-26 -49H26V-45H-26Z" />
        <ellipse cy="-49" rx="26" ry="3.5" />
        <path
          d="M-15 -60h13q0 11 -6.5 11T-15 -60ZM-15 -58q-8 -1 -3 5h4"
          fill="var(--sky-honey)"
        />
        <path
          className="sky-steam"
          d="M-11 -65q-5 -5 0 -10t0 -8m6 16q-3 -3 0 -7"
          strokeWidth="1"
          fill="none"
        />
        <path d="M4 -56h15v6H4zM7 -56v-5h15v5z" />
      </g>
    </>
  );
}
