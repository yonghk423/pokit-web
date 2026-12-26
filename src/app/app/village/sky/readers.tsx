import visitors from "@/assets/daylight/village/village-visitors.webp";

// Source rectangles and shoe anchors in pixels on the transparent sheet.
const poses = {
  browsing: { left: 153, top: 22, width: 281, height: 478, anchor: 244 },
  "standing-reader": { left: 647, top: 10, width: 211, height: 494, anchor: 748 },
  neighbor: { left: 1139, top: 17, width: 208, height: 485, anchor: 1203 },
  "coffee-to-go": { left: 173, top: 519, width: 175, height: 495, anchor: 255 },
  "seated-reader": { left: 577, top: 596, width: 325, height: 418, anchor: 735 },
  "seated-coffee": { left: 1064, top: 586, width: 327, height: 428, anchor: 1230 },
} as const;

type ReaderProps = {
  person: keyof typeof poses;
  x: number;
  floor: number;
  height: number;
};

export function Reader({ person, x, floor, height }: ReaderProps) {
  const pose = poses[person];
  const scale = height / pose.height;
  return (
    <g
      data-person={person}
      transform={`translate(${x} ${floor})`}
    >
      <ellipse
        cy="-1"
        rx={height * 0.19}
        ry={height * 0.015}
        fill="currentColor"
        stroke="none"
        opacity=".1"
      />
      <svg
        x={(pose.left - pose.anchor) * scale}
        y={-height}
        width={pose.width * scale}
        height={height}
        viewBox={`${pose.left} ${pose.top} ${pose.width} ${pose.height}`}
        overflow="hidden"
      >
        <image href={visitors.src} width={visitors.width} height={visitors.height} />
      </svg>
    </g>
  );
}

export function CafeReaders() {
  return (
    <>
      <Reader person="seated-reader" x={-53} floor={0} height={100} />
      <Reader person="seated-coffee" x={53} floor={0} height={99} />
      <g strokeWidth="1.5" fill="var(--sky-paper)">
        <path d="M0 -46V-4M-13 -3Q0 -9 13 -3ZM-26 -49H26V-45H-26Z" />
        <ellipse cy="-49" rx="26" ry="3.5" />
        <path d="M-15 -60h13q0 11 -6.5 11T-15 -60ZM-15 -58q-8 -1 -3 5h4" />
        <g className="sky-wash" fill="var(--color-village-apricot)" transform="translate(2 1)">
          <path opacity=".38" d="M-16 -57Q-16 -63 -8 -61T0 -58Q3 -51 -4 -50Q-6 -45 -13 -48T-16 -57Z" />
          <path opacity=".78" d="M-14 -55Q-12 -59 -7 -58C-1 -60 1 -55 -3 -52Q-9 -46 -13 -52Z" />
          <circle cx="1" cy="-61" r="1.4" opacity=".65" />
        </g>
        <g strokeWidth="1.25" fill="none">
          <path className="sky-steam" d="M-11 -65q-5 -5 0 -10t0 -9" />
          <path className="sky-steam" d="M-5 -66q4 -4 0 -8t0 -7" />
        </g>
        <path d="M4 -56h15v6H4zM7 -56v-5h15v5z" />
      </g>
    </>
  );
}
