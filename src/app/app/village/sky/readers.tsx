import cafe from "@/assets/daylight/village/cafe-guests.webp";
import visitors from "@/assets/daylight/village/village-visitors.webp";

// Source rectangles and horizontal anchors in pixels on each transparent sheet.
const poses = {
  browsing: { sheet: visitors, left: 199, top: 13, width: 233, height: 490, anchor: 298 },
  "standing-reader": { sheet: visitors, left: 652, top: 0, width: 201, height: 509, anchor: 754 },
  neighbor: { sheet: visitors, left: 1117, top: 8, width: 198, height: 498, anchor: 1232 },
  "coffee-to-go": { sheet: visitors, left: 178, top: 515, width: 214, height: 509, anchor: 281 },
  "seated-reader": { sheet: visitors, left: 580, top: 563, width: 349, height: 461, anchor: 753 },
  "seated-coffee": { sheet: visitors, left: 1081, top: 554, width: 344, height: 470, anchor: 1252 },
  "cafe-reader": { sheet: cafe, left: 62, top: 4, width: 260, height: 358, anchor: 192 },
  "cafe-coffee": { sheet: cafe, left: 387, top: 3, width: 307, height: 358, anchor: 541 },
  barista: { sheet: cafe, left: 782, top: 9, width: 217, height: 350, anchor: 891 },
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
  const facing = person === "seated-coffee" || person === "barista" ? -1 : 1;
  return (
    <g
      data-person={person}
      transform={`translate(${x} ${floor}) scale(${facing} 1)`}
    >
      {person !== "barista" && (
        <ellipse
          cy="-1"
          rx={height * 0.19}
          ry={height * 0.015}
          fill="currentColor"
          stroke="none"
          opacity=".1"
        />
      )}
      <svg
        x={(pose.left - pose.anchor) * scale}
        y={-height}
        width={pose.width * scale}
        height={height}
        viewBox={`${pose.left} ${pose.top} ${pose.width} ${pose.height}`}
        overflow="hidden"
      >
        <image href={pose.sheet.src} width={pose.sheet.width} height={pose.sheet.height} />
      </svg>
    </g>
  );
}

export function CafeReaders({ indoors = false }: { indoors?: boolean }) {
  return (
    <>
      <Reader person={indoors ? "cafe-reader" : "seated-reader"} x={-53} floor={0} height={100} />
      <Reader person={indoors ? "cafe-coffee" : "seated-coffee"} x={53} floor={0} height={99} />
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
