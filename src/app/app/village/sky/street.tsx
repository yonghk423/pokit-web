import { memo } from "react";
import { CafeReaders, Reader } from "./readers";

const paper = "var(--sky-paper)";
const ink = "currentColor";
const honey = "var(--sky-honey)";
const count = (n: number) => Array.from({ length: n }, (_, i) => i);

// Separate plates for solid ink, stippling and hatching. Keep the patterns
// local to each illustration so they survive WebKit compositing the layers.
export function Plates({ id }: { id: string }) {
  return (
    <defs>
      <radialGradient id={id + "-glow"}>
        <stop stopColor={honey} />
        <stop offset="1" stopColor={honey} stopOpacity="0" />
      </radialGradient>
      {/* A loose 100 × 100 wash. Offset passes leave dry edges and flecks of pigment. */}
      <g id={id + "-wash"} stroke="none">
        <path opacity=".21" d="M6 38Q-4 14 26 15L22 11Q36 14 61 5T88 12Q102 10 99 36L95 35Q106 55 90 73Q97 83 78 84L48 91L54 87Q13 107 8 90Q-6 80 3 65L1 68Q-3 47 6 38Z" />
        <path opacity=".27" d="M5 57Q27 33 55 31L38 31Q57 21 76 22L70 19Q101 7 89 36L85 33Q70 57 54 57L64 58Q19 72 12 86Q-1 88 5 57Z" />
        <path opacity=".35" d="M-2 60Q19 41 57 33L9 54ZM12 63L76 32L40 52ZM24 62Q58 39 97 35L61 44ZM0 93L17 80L9 88ZM16 88L64 67L42 78ZM59 15L84 3L77 8ZM49 20L66 10L59 16Z" />
        <path opacity=".24" d="M13 48Q30 34 68 28L34 37L47 36ZM45 81L92 54Q85 69 69 71L78 65ZM3 31Q7 21 15 21ZM61 91L83 85L75 89Z" />
        <circle cx="96" cy="79" r="2.1" opacity=".44" />
        <circle cx="91" cy="88" r="1.2" opacity=".56" />
      </g>
      <pattern id={id + "-dots"} width="4" height="4" patternUnits="userSpaceOnUse" stroke="none" fill={ink}>
        <circle r=".73" cx="1" cy="1" />
        <circle r=".73" cx="3" cy="3" />
      </pattern>
      <pattern id={id + "-shade"} width="3.5" height="3.5" patternUnits="userSpaceOnUse">
        <path d="M0 3.5 3.5 0" stroke={ink} strokeWidth=".85" />
      </pattern>
      <g id={id + "-star"} strokeWidth="1.3">
        <path d="M0 -10Q0 0 -7 0Q0 0 0 10Q0 0 7 0Q0 0 0 -10" fill={paper} />
        <path d="M-5 -6 -3 -4M4 4 6 6" />
      </g>
      <g id={id + "-sprig"} strokeWidth="1.08">
        <path d="M-21 3Q-19 -3 -14 -2M-13 -6Q-9 -11 -6 -8M-2 -11Q2 -16 7 -12M10 -8Q16 -9 16 -4M19 0Q23 -2 24 4M-22 9l4 -2M-15 3l7 -4M-10 6l4 -3M3 -6l4 -2M10 0l4 -3M3 7l6 -4M11 7l2 -1M-7 11l6 -2M-8 -5l2 -1M-1 2l4 -3M16 10q6 0 7 -3M-18 14l4 -2" />
        <path d="M-2 13q6 1 8 -3M-14 17l3 -1M1 17l4 -2" strokeWidth="1.8" />
      </g>
      <g id={id + "-pot"} fill={paper}>
        <path
          d="M-1 2Q-4 -13 -16 -27Q-14 -9 -1 2M-1 1Q-2 -19 4 -40Q10 -16 -1 1M3 1Q7 -23 17 -26Q15 -6 3 1M-3 0Q-11 -23 -22 -17Q-15 -4 -3 0M6 0Q16 -14 20 -10L10 1M-6 -1Q-14 -31 -10 -36L-2 -7"
          strokeWidth="1.2"
        />
        <g className="sky-wash" fill="var(--color-village-leaf)" transform="translate(-3 -4) rotate(-8)">
          <path opacity=".34" d="M-5 1Q-26 -8 -23 -22Q-21 -29 -13 -24Q-10 -48 -5 -29Q1 -48 7 -39C12 -33 6 -22 9 -21Q19 -36 21 -22Q20 -17 16 -14Q27 -16 22 -9Q13 3 -5 1Z" />
          <path opacity=".76" d="M-2 0C-5 -5 -25 -9 -18 -20Q-15 -21 -11 -15Q-20 -37 -12 -30L-4 -14Q-1 -40 6 -35T1 -7C12 -26 25 -27 12 -14L5 -6Q19 -18 20 -11Q17 -4 4 -3Z" />
          <path opacity=".53" d="M12 -7Q25 -18 28 -11Q30 -7 24 -6L20 -4Q16 -1 9 -3Z" />
          <circle cx="18" cy="-31" r="2.7" opacity=".68" />
          <circle cx="23" cy="-34" r="1" opacity=".5" />
        </g>
        <path d="M-14 2H14L11 24H-11Z" />
        <path d="M-16 -1H16V4H-16ZM-10 22H9M-9 8L-7 19M-6 8l1 5" />
      </g>
    </defs>
  );
}

const branches =
  "M-11 3Q-4 -37 -6 -98Q-5 -128 -23 -148L-50 -179 -42 -177 -26 -162Q-45 -187 -46 -211L-39 -191Q-28 -166 -10 -156Q-14 -187 -30 -203L-56 -220 -37 -213 -49 -232Q-30 -208 -18 -204L-26 -225 -8 -196 -11 -253 -5 -228 5 -250 -4 -211Q-5 -179 1 -164Q14 -181 14 -198L12 -230 18 -210 35 -236 21 -201Q40 -214 48 -230L38 -208Q12 -184 8 -158Q33 -172 41 -194L42 -183 72 -205 51 -184 32 -173 6 -149Q2 -128 4 -92L7 -36 14 2";
function Tree({ id, right = false }: { id: string; right?: boolean }) {
  // A few irregular crowns overlap in the same way as short pen strokes.
  const crowns = [
    [-73, -201, 31],
    [-64, -232, 39],
    [-43, -262, 41],
    [-14, -278, 38],
    [16, -283, 41],
    [45, -256, 42],
    [71, -239, 37],
    [74, -207, 33],
    [53, -187, 33],
    [-42, -186, 31],
    [2, -251, 48],
    [13, -217, 34],
    [-21, -221, 31],
    [1, -188, 23],
  ];
  return (
    <g transform={right ? "translate(440 461) scale(-.82 1.28)" : "translate(90 459) scale(1.08 1.14)"}>
      <path d="M-26 2Q1 -1 30 3L130 8 21 10Z" fill={"url(#" + id + "-dots)"} stroke="none" />
      <g className="sky-crown">
        <path
          fill={paper}
          stroke="none"
          d="M-32 -151Q-144 -181 -93 -244Q-50 -329 11 -309Q89 -304 95 -237Q132 -173 21 -152Z"
        />
        {crowns.map(([x, y, r], i) => (
          <g key={x} transform={"translate(" + x + " " + y + ") rotate(" + (((i * 47) % 110) - 55) + ")"}>
            {i % 4 !== 1 && (
              <path
                fill={right
                  ? (i % 3 ? "var(--paint-clay)" : "var(--color-village-apricot)")
                  : (i % 3 ? "var(--color-village-leaf)" : "var(--color-wash)")}
                opacity={i % 3 ? ".26" : ".44"}
                stroke="none"
                transform={`translate(-4 -5) scale(${r / 31})`}
                d="M-22 9 Q-38 -15 -21 -15 Q-18 -35 -1 -24 Q9 -35 22 -17 Q35 -18 26 -3 Q37 7 14 16 Q4 28 -6 14Q-19 24 -22 9Z"
              />
            )}
            <use href={"#" + id + "-sprig"} transform={"scale(" + r / 25 + ")"} />
            {i % 3 === 0 && (
              <use href={"#" + id + "-sprig"} transform="rotate(73) translate(9 3) scale(.65)" />
            )}
          </g>
        ))}
      </g>
      <path d={branches} fill="var(--paint-horizon)" strokeWidth="1.55" />
      <path
        d="M-6 -2L-1 -26 -1 -109M-3 -125Q-6 -145 -22 -156M3 -141L19 -161 M-7 -177l6 36M-17 -185l4 10M2 -96 1 -66 M2 -49 5 -10M-5 -71l2 -22M-8 -4l1 -7M9 -4l-3 -11M-14 0L-21 4M-4 -19l3 -32"
        strokeWidth="1.1"
      />
      <path d="M-21 3H19M-16 6H10 M-27 6H-24" />
    </g>
  );
}

const bindings = [
  paper, "var(--paint-roof)", ink, "var(--paint-sage)", paper, "var(--paint-blue)",
  "var(--paint-wood)", paper, ink, "var(--paint-rose)", "var(--paint-apron)",
];

export function Books({ x, y, cols, rows, highlight }: {
  x: number;
  y: number;
  cols: number;
  rows: number;
  highlight?: [row: number, column: number];
}) {
  return (
    <g transform={"translate(" + x + " " + y + ")"} strokeWidth="1.35">
      {count(rows).map((r) => (
        <g key={r} transform={"translate(0 " + r * 20 + ")"}>
          {count(cols).map((i) => {
            const h = 9 + (((i + 1) * 27 + r * 13) % 8);
            const accent = highlight?.[0] === r && highlight[1] === i;
            const binding = accent ? paper : bindings[(i * (r % 2 ? 7 : 3) + r * 5 + x) % bindings.length];
            return (
              <g key={i} transform={"translate(" + i * 6 + " 0)" + ((i + r) % 7 === 1 ? " rotate(-9)" : "")}>
                <rect y={-h} width={4.1} height={h} fill={binding} />
                {accent && (
                  <g className="sky-wash" fill="var(--color-village-apricot)" transform={`scale(1 ${h / 14})`}>
                    <path opacity=".42" d="M-1 -14Q0 -18 4 -16T5 -8Q6 3 3 1T-1 -14Z" />
                    <path opacity=".72" d="M.5 -11Q4 -16 4 -10L3 -4Q5 0 1 -1Z" />
                  </g>
                )}
                <path stroke={binding === ink ? paper : ink} strokeWidth=".72" d={"M.5 " + (3 - h) + "h3 M.5 -3h3"} />
              </g>
            );
          })}
          <path d={"M-3 1H" + (cols * 6 + 1)} strokeWidth="2.4" />
        </g>
      ))}
    </g>
  );
}

function Bicycle() {
  return (
    <g transform="translate(95 446)" strokeWidth="1.75">
      <path d="M-16 34H106M-26 36H27M49 38H84" strokeWidth="1" />
      {[0, 72].map((x) => (
        <g key={x} transform={"translate(" + x + " 9)"}>
          <circle r="23.8" fill={paper} strokeWidth="3.1" />
          <circle r="20.9" strokeWidth=".9" />
          {count(10).map((i) => (
            <path key={i} transform={"rotate(" + i * 18 + ")"} d="M-21 0H21" strokeWidth=".69" />
          ))}
        </g>
      ))}
      <path
        d="M0 9 25 -21 36 9 0 9M35 9 61 -21 25 -21M72 9 57 -35 68 -38q5 3 0 6M27 -18 20 -32"
        stroke={paper}
        strokeWidth="5.5"
      />
      <path
        d="M0 9 25 -21 36 9 0 9M35 9 61 -21 25 -21M72 9 57 -35 68 -38q5 3 0 6M27 -18 20 -32"
        strokeWidth="2.55"
      />
      <path d="M10 -34q7 -2 20 0L28 -31H13ZM-18 -20H13V-17H-18Z" fill={ink} />
      <circle cx="36" cy="9" r="6" fill={paper} />
      <path d="M33 4l7 14h5M-11 -17 -1 9 10 -17M58 -27l5 -3 16 -1 -2 11H63Z" />
    </g>
  );
}

function Pavement({ id }: { id: string }) {
  return (
    <g>
      <path d="M4 443H509M-3 448H293M317 448H428M430 470h68M11 469h123M233 466h154M286 483H485M63 486H225M130 492h47M318 487h44" />
      <path
        d="M45 449 18 481M142 451l-17 38M214 447l-12 31M274 449l-5 37M338 450l5 25M389 447l14 40M452 452l29 28"
        strokeWidth="1.15"
      />
      <path fill={"url(#" + id + "-dots)"} stroke="none" d="M0 443H452L403 454H202L73 464H0Z" />
      <path
        strokeWidth="1"
        d="M96 478h22m211 -18h22M165 465h6M377 474h4M88 489h6M227 491h16M309 480h43M251 459h9M408 480h18"
      />
    </g>
  );
}

export function Pendant({ x, y, plate }: { x: number; y: number; plate?: string }) {
  return (
    <g transform={"translate(" + x + " " + y + ")"}>
      {plate && (
        <ellipse
          className="shop-halo"
          fill={`url(#${plate}-glow)`}
          stroke="none"
          cy="42"
          rx="36"
          ry="42"
          style={{ animationDelay: `-${x % 7}s` }}
        />
      )}
      <path d="M0 0V24" />
      <circle cx="0" cy="30" r="6" fill={paper} />
      <g className="sky-wash" fill="var(--color-village-apricot)" transform={x % 3 === 0 ? "translate(-2 2) scale(-1 1)" : "translate(2 1)"}>
        <path opacity=".32" d="M-8 31Q-5 25 4 26Q12 27 9 34C8 37 4 36 1 40Q-9 41 -8 31Z" />
        <path opacity=".82" d="M-5 31Q-2 26 5 28Q11 33 4 35Q-4 39 -5 31Z" />
        {x % 3 === 0 && <circle cx="6" cy="40" r="1.5" opacity=".6" />}
      </g>
      <path d="M-11 29Q-6 18 0 19Q7 18 11 29Z" fill={ink} />
      <path d="M-8 34l-3 4M8 34l3 4M0 37v4" strokeWidth="1" />
    </g>
  );
}

function Bookshop({ panorama }: { panorama: boolean }) {
  return (
    <>
      {!panorama && (
        <g strokeWidth="1" opacity=".72">
          <path d="M381 440V279h35v29h28v126M391 304h18M391 309h18M451 440V351H480V428M463 377v23M461 378h10M395 319v18M406 319v18M412 385h14M393 362h31M430 366v16" />
          <path d="M365 287l89 -91m-36 21 79 -84m-90 150 61 -61M304 163l31 -32" />
        </g>
      )}
      <g fill={paper}>
        <path d="M-6 260V191H387V443H-6Z" />
        <use className="sky-wash" href="#books-wash" transform="translate(97 196) scale(2.94 .64)" fill="var(--color-village-leaf)" opacity=".66" />
        <path
          d="M0 201H387M6 211H379M21 227H391M0 241H387M0 250H387M361 240v-13M309 241v-13M226 240v-12M271 227v-14M180 227v-16M372 211v-9M293 211v-10M218 211v-10"
          strokeWidth="1"
        />
        <path d="M-1 192H392V201H-1M-2 249H395V255H-2" strokeWidth="2.8" />
        <path d="M0 255H390V291H0Z" fill={ink} />
        <path d="M1 258H385V288H1" stroke={paper} fill="none" strokeWidth="1" />
        <text
          x="266"
          y="280"
          textAnchor="middle"
          fontSize="19.5"
          fontFamily="Georgia,serif"
          letterSpacing="2"
          fill={paper}
          stroke="none"
        >
          DAYLIGHT BOOKS
        </text>
        <path d="M0 291h393v5H0 M4 300h374v140H4Z" strokeWidth="3" />
        <path d="M392 296l11 5v138h-11Z" fill="url(#books-shade)" stroke="none" />
      </g>
      <path d="M6 304H376V409H6Z" className="sky-glass" />
      <use className="sky-wash" href="#books-wash" transform="translate(96 304) scale(1.32 .98)" fill="var(--color-village-apricot)" opacity=".54" />
      <Books x={15} y={389} cols={7} rows={2} />
      <Books x={123} y={364} cols={18} rows={3} />
      <Books x={333} y={345} cols={7} rows={4} />
      <Pendant x={145} y={304} plate="books" />
      <Pendant x={225} y={304} plate="books" />
      <g strokeWidth="3.4">
        <path d="M2 304H379V413H2M1 322H242M320 322H378M35 304v108M112 304v107M177 304v106M239 304v132M325 304v131M245 299V443M319 299V443" />
        <path d="M0 415H241V440H0ZM325 415H379V440H325Z" fill={paper} />
        <path d="M0 420H236V435H0M330 420H374V435H330Z" strokeWidth="1.3" />
        <path d="M245 304H318V439H245Z" fill={ink} />
        <path d="M250 308H313V320H250Z" fill={paper} strokeWidth="1" />
        <path d="M250 439L271 419H289L313 439" stroke={honey} fill={honey} strokeWidth="1" />
        <path
          d="M294 330v88m-32 -83v80m13 -33h14m-14 5h14m-14 6h14m-14 5h14"
          stroke={honey}
          strokeWidth="1.3"
        />
      </g>
      <g strokeWidth="1">
        <path d="M119 342l13 -13M124 348l17 -19M178 350l19 -21M218 372l16 -19M344 352l17 -18M354 355l10 -12" />
        <path d="M182 195l26 36h176v-32M382 296H4l23 19h361Z" fill="url(#books-dots)" stroke="none" />
      </g>
      <path d="M344 265V216H388" strokeWidth="3" />
      <path d="M348 217q20 23 29 0M370 215v11" />
      <circle cx="370" cy="236" r="15" strokeWidth="2.75" fill={paper} />
      <path d="M360 231q6 0 10 3 4 -3 10 -3v10q-7 -1 -10 2 -4 -3 -10 -2ZM370 234v9" strokeWidth="1.45" />
      <use href="#books-pot" x="339" y="429" />
      <g transform="translate(202 409)" fill={paper}>
        <path d="M0 51 13 -1H39L50 51 46 52 32 3 20 4 5 53Z" />
        <path d="M0 43 13 0H40L30 43Z" strokeWidth="2.7" />
        <path d="M12 33l4 -13 10 1 -3 12ZM16 11h16m-17 4h13M9 37h16" strokeWidth="1.2" />
        <g className="sky-wash" fill="var(--color-village-apricot)">
          <path opacity=".38" d="M13 32Q11 25 17 22T31 23L29 31Q28 37 20 35L14 34Z" />
          <path opacity=".78" d="M17 27Q17 23 22 24Q32 20 27 28Q26 32 23 32Q15 35 17 27Z" />
        </g>
      </g>
    </>
  );
}

function Cafe({ panorama }: { panorama: boolean }) {
  return (
    <>
      {!panorama && (
        <g opacity=".75" strokeWidth="1.2">
          <path d="M132 444H21M102 427V265H139M77 418V300H98M53 435V354H71M81 321H98M114 312H139M110 280H127M112 290H126M106 365H123M85 358V329M91 329v29M24 314l73 -78M72 242l47 -47M54 239l78 -82" />
        </g>
      )}
      <path fill={paper} d="M130 261H532V442H130Z" />
      <use className="sky-wash" href="#cafe-wash" transform="translate(111 226) scale(3.52 .52)" fill="var(--paint-clay)" opacity=".83" />
      <path d="M127 446V231H529M124 262H540M131 305H533M127 439H530" strokeWidth="4" />
      <path d="M135 267H530V410H135Z" className="sky-glass" />
      <use className="sky-wash" href="#cafe-wash" transform="translate(240 294) scale(1.96 1.16)" fill="var(--color-village-apricot)" opacity=".48" />
      <g strokeWidth="4.2">
        <path d="M168 232V443M240 230V443M301 231V440M365 231V440M421 233V443M481 233V443M535 231V443M128 305H533M132 410H521" />
        <path d="M169 310H239V441H169Z" fill={ink} />
        <path d="M175 313H232V321H175Z" fill={paper} strokeWidth="1" />
        <path d="M176 439L197 419H213L232 439" fill={honey} strokeWidth="1" />
        <path d="M220 330v88m-30 -83v80m13 -25h10m-10 4h10m-10 4h10" stroke={honey} strokeWidth="1.3" />
      </g>
      <g fill={ink} stroke="none" fontFamily="Georgia,serif" textAnchor="middle">
        <text
          x={panorama ? 241 : 237}
          y={panorama ? 253 : 204}
          fontSize={panorama ? 19 : 23}
          letterSpacing="2.8"
          fontWeight="600"
        >
          CAFÉ DE LUNE
        </text>
        {!panorama && (
          <text x="237" y="219" fontSize="8.8" letterSpacing="3">
            COFFEE · ROASTERS
          </text>
        )}
      </g>
      <g transform="translate(312 340)">
        <path d="M-22 64V32H72L75 65M-12 57H57M-35 33H78V38H-35ZM-15 17H4V32H-15ZM-12 25h14M25 12H52V32H25ZM27 17H49M32 20v7m10 -7v7" />
        <path d="M-19 32h81l-6 6h-74ZM-11 43H70V64H-11Z" fill="url(#cafe-shade)" stroke="none" />
        <path fill={paper} d="M-58 33H-12V55H-58ZM-54 29H-15V32H-54ZM-54 39H-15M-54 47H-16" />
        {count(4).map((i) => (
          <path
            key={i}
            d="M0 0q1 -7 7 -3l1 3Z M-2 8q3 -6 8 -3l1 3Z"
            transform={"translate(" + (-52 + i * 10) + " 45)"}
            strokeWidth="1.1"
          />
        ))}
      </g>
      <Pendant x={266} y={306} plate="cafe" />
      <Pendant x={334} y={306} plate="cafe" />
      <Pendant x={394} y={306} plate="cafe" />
      <path
        d="M133 321l28 -31M244 351l28 -33M250 352l16 -20M307 329l16 -18M371 358l16 -19M488 349l15 -17M379 357l11 -12"
        strokeWidth="1.2"
      />
      <path d="M121 266H520V302H162Z" fill="url(#cafe-dots)" stroke="none" />
      <path d="M108 270H536V278H113ZM107 270 126 261H529" fill={ink} strokeWidth="2.6" />
      <path d="M115 279H502M123 282H471M164 279l11 13M414 280l10 12" strokeWidth="1.3" />
      <path d="M125 443h42m72 -24h180M238 426h187M242 429h195M488 420h40M493 428h33" />
      <use href="#cafe-pot" x="264" y="422" />
      <path fill={paper} d="M304 437H417V463H302ZM298 435h117v6H298Z" />
      <path d="M308 445H409M306 450H392M307 455H400M315 463l-4 8m79 -8 6 8M292 471H404" />
    </>
  );
}

function Leaves({ cafe }: { cafe: boolean }) {
  return (
    <g transform={cafe ? "translate(438 225) scale(-1 1)" : "translate(80 225)"}>
      {["", "translate(26 -30)", "translate(-17 8)"].map((pose, i) => (
        <g key={pose} transform={pose}>
          <g className="street-leaf" style={{ animationDelay: `-${i * 3.2 + (cafe ? 1.6 : 0)}s` }}>
            <path d="M-7 -4Q3 -6 7 5Q-3 6 -7 -4ZM-9 -6 -1 0" fill={cafe ? "var(--paint-clay)" : "var(--paint-apron)"} strokeWidth="1.1" />
          </g>
        </g>
      ))}
    </g>
  );
}

function Foreground({ cafe, panorama }: { cafe: boolean; panorama: boolean }) {
  if (!cafe)
    return (
      <>
        <g className="street-plane">
          <Tree id="books" />
        </g>
        <g transform="translate(-41 0)">
          <Bicycle />
        </g>
        <Leaves cafe={false} />
        <path d="M181 348h48" strokeWidth="2.4" />
        <g fill={paper} strokeWidth="1.25">
          <path d="M184 347v-16h6v16Zm7 0v-18h5v18Zm22 0v-16h5v16Zm6 0v-13h6v13Z" />
          <path d="M185 335h4m3 -2h3m19 9h3m3 -4h4" />
          <path d="M199 347l3 -18 8 1 -3 17Z" />
          <g className="sky-wash" fill="var(--color-village-apricot)" transform="translate(2 -2)">
            <path opacity=".38" d="M198 342Q199 325 205 324T211 337Q207 349 202 348T198 342Z" />
            <path opacity=".78" d="M199 341L203 331Q211 326 208 336L205 345Q197 350 199 341Z" />
          </g>
        </g>
        <Reader person="browsing" x={174} floor={453} height={111} />
        <Reader person="standing-reader" x={357} floor={463} height={116} />
        <Reader person="neighbor" x={panorama ? 427 : 446} floor={455} height={102} />
      </>
    );
  return (
    <>
      <g className="street-plane">
        <Tree id="cafe" right />
      </g>
      <path d="M388 418h95v53h-95Z" fill={ink} />
      <Leaves cafe />
      <path d="M395 424h81m-83 42h27" stroke={paper} strokeWidth="1.1" />
      <path d="M402 418q-2 -14 -12 -15l8 15M405 418l-3 -27 8 27M409 418q8 -16 12 -14l-8 14M448 418l7 -20 -1 20M457 418l12 -29 -6 28M468 418l11 -16 -6 16" />
      <Reader person="coffee-to-go" x={137} floor={452} height={112} />
      <g transform="translate(299 477)">
        <CafeReaders />
      </g>
    </>
  );
}

// A real hinge, anchored to the frame, rather than scaling the illustration.
function Door({ cafe }: { cafe: boolean }) {
  return (
    <span className={cafe ? "sky-hinge cafe-entrance" : "sky-hinge"}>
      <svg
        className="sky-door"
        viewBox="0 0 64 118"
        preserveAspectRatio="none"
        stroke={ink}
        strokeWidth="2"
        fill={paper}
      >
        <path d="M1 1H63V117H1Z" fill={cafe ? "var(--paint-roof)" : "var(--paint-sage)"} />
        <path className="sky-glass" d="M6 5H58V83H6Z" />
        <path d="M6 89H58V111H6ZM8 30H56M30 6V29M14 66l22 -26m-14 24 9 -11" fill="none" strokeWidth="1.5" />
        <path d={cafe ? "M10 46V62" : "M54 46V62"} strokeWidth="4" />
        <path d="M23 40h20V50H23ZM24 39l8 -7 9 7" strokeWidth="1.1" />
        <path d="M26 44H40M27 46h9" strokeWidth="1" />
      </svg>
    </span>
  );
}

function UpperStorey({ cafe }: { cafe: boolean }) {
  const roof = cafe ? 231 : 191;
  const wash = cafe ? "#cafe-wash" : "#books-wash";
  return (
    <g transform={`translate(${cafe ? 128 : -14} ${roof})`} strokeWidth="1.3" fill={paper}>
      <path d="M4 -131H395V0H4ZM1 -131V-138H398V-131ZM6 -126H394M5 -12H391M2 -6H393" />
      <path d="M12 -139 33 -155H373L392 -139ZM73 -153V-171H91V-154M71 -172H93V-176H71Z" />
      <g className="sky-wash" opacity=".65">
        <use href={wash} fill={cafe ? "var(--paint-clay)" : "var(--paint-blue)"} transform="translate(16 -162) scale(3.74 .3)" />
        <use href={wash} fill={cafe ? "var(--color-pink)" : "var(--color-wash)"} transform="translate(9 -136) scale(3.8 1.3)" />
        <use href={wash} fill="var(--color-village-apricot)" transform="translate(348 -67) scale(-2.3 .67)" opacity=".54" />
      </g>
      <path d="M5 -130H394L366 -119H5Z" fill={ink} opacity=".13" stroke="none" />
      {[34, 122, 210, 298].map((x, i) => (
        <g key={x} transform={`translate(${x} -26)`}>
          <path d="M0 0V-57a30 30 0 0 1 60 0V0ZM-4 0H64V5H-4Z" strokeWidth="2" />
          <path d="M5 0V-57a25 25 0 0 1 50 0V0Z" fill="var(--sky-glass)" />
          <use href={wash} className={i === (cafe ? 1 : 3) ? "attic-light" : undefined}
            transform="translate(3 -79) scale(.54 .82)" opacity=".39"
            fill={i % 2 ? "var(--color-village-apricot)" : "var(--paint-blue)"} />
          <path d="M5 -57H55M5 -29H55M30 -82V0M12 -74 30 -57 48 -74M17 -56V-1M43 -56V0" />
          <path d="M10 -36 23 -49M23 -41l-9 9M36 -10l10 -11" strokeWidth=".9" />
          {cafe && (
            <path d="M-4 0V-21H64V0M-3 -17H62M4 0V-17M13 0V-17M22 0V-17M31 0V-17M40 0V-17M49 0V-17M58 0V-17" />
          )}
        </g>
      ))}
    </g>
  );
}

// Wrap the cornice and upper windows around the corner. The hinged side
// meets the original drawing at x=387 for the bookshop and x=127 for the café.
function SideWall({ cafe }: { cafe: boolean }) {
  return (
    <span className="street-wall">
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 146 252"
        preserveAspectRatio="none"
        fill="none"
        stroke={ink}
        strokeWidth="3"
      >
        <g transform={cafe ? "translate(146 0) scale(-1 1)" : undefined}>
          <path d="M0 1H146V251H0ZM0 10H146M0 247H146M0 217H146" />
          <path
            d="M0 0H146V248H0Z"
            fill={"url(#" + (cafe ? "cafe" : "books") + "-shade)"}
            opacity=".36"
            stroke="none"
          />
          {cafe ? (
            <path d="M0 37H146V56H0ZM0 86H146V92H0ZM38 0V38M84 0V38M120 0V38" fill={ink} />
          ) : (
            <path d="M0 64H146V101H0ZM0 107H146M0 50H146" fill={ink} />
          )}
          {[12, 57, 102].map((x) => (
            <g key={x} transform={"translate(" + x + " 120)"}>
              <path d="M0 0H32V95H0ZM0 24H32M16 0V95" fill="var(--sky-glass)" />
              <path d="M1 90H30M5 58l7 -14M21 48l7 -14M4 73l9 -18" strokeWidth="1.5" />
            </g>
          ))}
        </g>
      </svg>
    </span>
  );
}

// Additional shop windows keep the outer edges covered on ultrawide monitors.
function OuterWindows({ cafe }: { cafe: boolean }) {
  const id = cafe ? "cafe-bay" : "book-bay";
  return (
    <g>
      <defs>
        <pattern id={id} width="116" height="520" patternUnits="userSpaceOnUse">
          <path
            d={cafe ? "M0 231H116V443H0V231M0 263H116M0 277H116" : "M0 192H116V443H0V192M0 201H116M0 250H116"}
            fill={paper}
            strokeWidth="3"
          />
          <path d={cafe ? "M0 264H116V276H0Z" : "M0 255H116V291H0Z"} fill={ink} />
          <path
            d="M0 304H116V412H0ZM0 322H116M58 304V412M0 420H116M0 435H116"
            fill="var(--sky-glass)"
            strokeWidth="3"
          />
          <path d="M16 359l22 -24m-14 28 11 -12M76 360l19 -21M0 448H116M23 448 9 478M0 479H116" />
          <Pendant x={84} y={304} plate="books" />
          {!cafe && <Books x={8} y={385} rows={2} cols={7} />}
        </pattern>
      </defs>
      <rect x={cafe ? 520 : -820} y="0" width="820" height="520" fill={"url(#" + id + ")"} stroke="none" />
    </g>
  );
}

export const Street = memo(function Street({
  cafe,
  panorama = false,
}: {
  cafe: boolean;
  panorama?: boolean;
}) {
  const id = cafe ? "cafe" : "books";
  return (
    <span aria-hidden="true" className="sky-print">
      {panorama && <SideWall cafe={cafe} />}
      <svg
        className="street-front"
        viewBox="0 0 520 520"
        width="520"
        height="520"
        stroke={ink}
        fill="none"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
        focusable="false"
      >
        <Plates id={id} />
        {panorama && <OuterWindows cafe={cafe} />}
        {panorama && <UpperStorey cafe={cafe} />}
        <Pavement id={id} />
        {cafe ? <Cafe panorama={panorama} /> : <Bookshop panorama={panorama} />}
        {!panorama && (
          <>
            <g transform={cafe ? "translate(69 119)" : "translate(279 81)"}>
              <path d="M1 5Q10 4 14 11Q16 3 26 0M38 23Q46 23 49 29Q52 22 58 21M5 43Q10 42 13 46Q15 40 21 40" />
            </g>
            <use href={"#" + id + "-star"} x={cafe ? 201 : 380} y={cafe ? 103 : 83} />
            <use href={"#" + id + "-star"} x={cafe ? 275 : 437} y={cafe ? 157 : 147} className="sky-glint" />
          </>
        )}
      </svg>
      <Door cafe={cafe} />
      <svg
        className="street-near"
        viewBox="0 0 520 520"
        fill="none"
        stroke={ink}
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <Foreground cafe={cafe} panorama={panorama} />
      </svg>
    </span>
  );
});
