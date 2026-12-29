import cafe from "@/assets/daylight/village/cafe-guests.webp";
import visitors from "@/assets/daylight/village/village-visitors.webp";

import sheet2 from "@/assets/daylight/village/village-visitors-02.webp";
import sheet3 from "@/assets/daylight/village/village-visitors-03.webp";
import sheet4 from "@/assets/daylight/village/village-visitors-04.webp";
import sheet5 from "@/assets/daylight/village/village-visitors-05.webp";
import sheet6 from "@/assets/daylight/village/village-visitors-06.webp";

// Keep a transparent three-pixel margin for antialiasing at miniature sizes.
function sprite(sheet: typeof visitors, left: number, top: number, width: number, height: number, flip = false) {
  return { sheet, left, top, width, height, anchor: left + width / 2, flip };
}

// Source rectangles and horizontal anchors in pixels on each transparent sheet.
const poses = {
  browsing: { sheet: visitors, left: 199, top: 13, width: 233, height: 490, anchor: 298 },
  "standing-reader": { sheet: visitors, left: 652, top: 0, width: 201, height: 509, anchor: 754 },
  neighbor: { sheet: visitors, left: 1117, top: 8, width: 198, height: 498, anchor: 1232 },
  "coffee-to-go": { sheet: visitors, left: 178, top: 515, width: 214, height: 509, anchor: 281 },
  "seated-reader": { sheet: visitors, left: 580, top: 563, width: 349, height: 461, anchor: 753 },
  "seated-coffee": { sheet: visitors, left: 1081, top: 554, width: 344, height: 470, anchor: 1252 },
  "red-beret": sprite(sheet2, 219, 13, 161, 494),
  "blue-jacket": sprite(sheet2, 655, 7, 200, 502, true),
  "mint-tote": sprite(sheet2, 1105, 20, 232, 488, true),
  "yellow-beanie": sprite(sheet2, 126, 574, 307, 443),
  "lavender-tea": sprite(sheet2, 609, 540, 323, 481, true),
  "green-umbrella": sprite(sheet2, 1096, 529, 285, 492),
  "teal-scarf": sprite(sheet3, 189, 22, 199, 484),
  "navy-cap": sprite(sheet3, 659, 4, 200, 501, true),
  "berry-skirt": sprite(sheet3, 1143, 21, 203, 484),
  "newspaper": sprite(sheet3, 112, 596, 353, 423, true),
  "lime-headphones": sprite(sheet3, 665, 521, 180, 499),
  "raincoat": sprite(sheet3, 1134, 528, 209, 491, true),
  "sketchbook": sprite(sheet4, 149, 9, 326, 493, true),
  "teal-satchel": sprite(sheet4, 642, 8, 231, 495),
  "laptop": sprite(sheet4, 1124, 39, 296, 456, true),
  "green-hood": sprite(sheet4, 203, 512, 166, 507),
  "gold-scarf": sprite(sheet4, 657, 535, 197, 484, true),
  "indigo-books": sprite(sheet4, 1146, 515, 203, 504),
  "yellow-pack": sprite(sheet5, 152, 6, 270, 493),
  "blue-dress": sprite(sheet5, 676, 13, 171, 492, true),
  "art-book": sprite(sheet5, 1148, 10, 212, 493),
  "sky-visor": sprite(sheet5, 169, 525, 272, 494, true),
  "sage-stripes": sprite(sheet5, 640, 517, 239, 501),
  "purple-journal": sprite(sheet5, 1096, 556, 336, 462, true),
  "lemon-purse": sprite(sheet6, 200, 15, 191, 490),
  "green-book": sprite(sheet6, 661, 6, 198, 503, true),
  "coral-camera": sprite(sheet6, 1133, 16, 184, 493),
  "blue-knit": sprite(sheet6, 163, 526, 314, 492, true),
  "tulips": sprite(sheet6, 646, 531, 216, 488),
  "violet-skater": sprite(sheet6, 1082, 524, 266, 494, true),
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
  const facing = person === "seated-coffee" || person === "barista" || ("flip" in pose && pose.flip) ? -1 : 1;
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
