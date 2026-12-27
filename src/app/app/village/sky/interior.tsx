import { memo } from "react";
import { Books, Pendant, Plates } from "./street";
import { CafeReaders, Reader } from "./readers";

const ink = "currentColor";
const paper = "var(--sky-paper)";

// Each print owns its gradient so the glass also works in separate WebKit SVG layers.
function WindowSky({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={id + "-sky"} x2="0" y2="1">
        <stop stopColor="var(--paint-zenith)" />
        <stop offset=".52" stopColor="var(--paint-sky)" />
        <stop offset=".84" stopColor="var(--paint-horizon)" />
        <stop offset="1" stopColor="var(--sky-paper)" />
      </linearGradient>
    </defs>
  );
}

function WindowSeat({ id }: { id: string }) {
  return (
    <>
      <WindowSky id={id} />
      <path d="M37 411V208a154 154 0 0 1 308 0v203Z" fill={paper} strokeWidth="4" />
      <path d="M46 397V208a145 145 0 0 1 290 0v189Z" fill={`url(#${id}-sky)`} />
      <g className="sky-wash">
        <use href={`#${id}-wash`} transform="translate(51 59) scale(2.68 1.63)" fill="var(--paint-blue)" opacity=".63" />
        <use href={`#${id}-wash`} transform="translate(343 151) scale(-2.72 1.5)" fill="var(--color-wash)" opacity=".57" />
        <use href={`#${id}-wash`} transform="translate(32 256) scale(2.65 1.08)" fill="var(--paint-clay)" opacity=".64" />
      </g>
      <g stroke="none">
        <circle cx="231" cy="252" r="56" fill={`url(#${id}-glow)`} opacity=".36" />
        <path d="M210 250c2 -27 43 -25 42 3 -1 28 -44 27 -42 -3Z" fill="var(--paint-sun)" opacity=".78" />
        <path className="window-clouds" fill="var(--color-village-paper)"
          d="M87 180q6-11 19-9c8-22 37-20 44-3q19-3 25 11c-36 2-60 4-88 1ZM168 222q6-6 15-5c9-15 33-14 38-2q15-2 22 6c-22 3-56 4-75 1Z" />
        <path fill="var(--paint-roof)" d="M84 296l33 -24 32 24Z" />
        <path fill="var(--paint-sage)" d="M195 298l21 -13 21 13v53h-42Z" />
        <path fill="var(--paint-wood)" d="M277 300h48v-22h10v72h-58Z" />
      </g>
      <path
        d="M49 201H334M191 57V397M112 80L191 201 271 80M51 141L191 201 331 141M48 208H335M117 209V397M265 209V397"
        strokeWidth="3"
      />
      <g strokeWidth="1.15">
        <path d="M47 346H85V296H111M84 296l33 -24 32 24v82m0 -52h46v-28l21 -13 21 13v53h40v-51h48v-22h10M58 334l42 -42M58 307l17 -17M286 272l39 -39M289 286l20 -20M158 245l12 -12M130 254l28 -28" />
        <path d="M304 389v-29m3 -6v-30m9 4v12m-180 0v-22m-7 9v-9m80 45v-52m15 0v12M60 356h18m-22 7h11" />
        <path
          className="sky-glint"
          d="M148 127q0 14 10 14 -10 0 -10 14 0 -14 -10 -14 10 0 10 -14M78 224q0 11 7 11 -7 0 -7 11 0 -11 -7 -11 7 0 7 -11"
        />
      </g>
      <path d="M23 398H359V408H23Z" fill={paper} />
      <path d="M21 410H362L345 426H21Z" stroke="none" fill={`url(#${id}-shade)`} />
      <use href={"#" + id + "-pot"} transform="translate(311 366) scale(1.25)" />
    </>
  );
}

function Bookcase({ id }: { id: string }) {
  return (
    <>
      <path d="M0 91H383V445H0" fill={paper} strokeWidth="5" />
      <g className="sky-wash">
        <use href={`#${id}-wash`} transform="translate(-38 60) scale(2.91 2.86)" fill="var(--color-village-apricot)" opacity=".43" />
        <use href={`#${id}-wash`} transform="translate(406 188) scale(-3.46 2.72)" fill="var(--color-wash)" opacity=".6" />
      </g>
      <path
        d="M0 80H397V90H0M0 442H392V457H0M363 91V443M172 93V443M183 93V443"
        fill="var(--paint-wood)"
        strokeWidth="3"
      />
      <path d="M0 94H383V104H0M386 97l18 24v330h-18" stroke="none" fill={`url(#${id}-shade)`} />
      <g transform="translate(2 148) scale(2.32 2.82)" strokeWidth="1">
        <Books x={0} y={0} cols={12} rows={6} highlight={[1, 4]} />
        <Books x={81} y={0} cols={12} rows={6} highlight={[3, 8]} />
      </g>
      <g className="sky-wash shelf-light" fill="var(--color-village-apricot)" opacity=".25">
        <path d="M235 95H326L98 427H15ZM342 95h14L124 432h-9Z" />
      </g>
      <g transform="translate(247 75) skewX(-14)" fill="var(--paint-wood)">
        <path d="M-8 0H0V395H-8ZM69 0H77V395H69Z" strokeWidth="3" />
        {Array.from({ length: 9 }, (_, i) => (
          <path key={i} d={`M0 ${i * 43 + 14}h69v6H0Z`} />
        ))}
      </g>
      <g transform="translate(354 52) scale(1.15)">
        <use href={`#${id}-pot`} />
        <use className="sky-wash" href={`#${id}-wash`} transform="translate(-17 3) scale(.3 .24)" fill="var(--paint-clay)" />
      </g>
      <g transform="translate(260 0)" strokeWidth="1.8">
        <g className="shelf-vine">
          <path d="M102 67q26 -24 41 -4t-3 58q-9 20 4 38" />
          <path fill="var(--paint-sage)" d="M126 57q4 -22 23 -17 -7 14 -23 17M148 78q-20 -2 -22 -16 17 -1 22 16M150 83q8 -20 26 -18 -6 16 -26 18M147 105q-16 -4 -15 -22 16 7 15 22M137 132q4 -21 24 -22 -3 16 -24 22M139 148q-15 -5 -16 -20 15 4 16 20M144 159q10 -11 13 -19 6 21 -13 19" />
          <path className="sky-wash" fill="var(--color-village-leaf)" opacity=".54" d="M123 63q7 -32 28 -24t-28 24M150 88q-31 -9 -23 -26t23 26M149 85q3 -25 29 -23 -8 23 -29 23M133 132q11 -30 32 -25t-32 25M142 163q-6 -14 17 -22t-17 22" />
        </g>
      </g>
      <path d="M0 457H394L465 486H84Z" fill={`url(#${id}-dots)`} opacity=".62" stroke="none" />
      <Reader person="browsing" x={161} floor={472} height={274} />
      <path fill={paper} d="M311 212h86v29h-86Zm-4 -4h94v4h-94Z" />
      <text
        x="354"
        y="232"
        fontFamily="Georgia,serif"
        textAnchor="middle"
        fontSize="13"
        letterSpacing="2.4"
        stroke="none"
        fill={ink}
      >
        FICTION
      </text>
    </>
  );
}

function BookCounter({ id }: { id: string }) {
  return (
    <>
      <g transform="translate(497 0) scale(-1 1)">
        <WindowSeat id={id} />
      </g>
      <path d="M86 38V110M408 38V110M63 105H431V158H63Z" fill={paper} />
      <use className="sky-wash" href={`#${id}-wash`} transform="translate(72 98) scale(3.61 .62)" fill="var(--color-village-apricot)" opacity=".58" />
      <path d="M69 111H425V152H69Z" strokeWidth="1" />
      <text
        x="247"
        y="140"
        fontFamily="Georgia,serif"
        fontSize="23"
        letterSpacing="3"
        textAnchor="middle"
        stroke="none"
        fill={ink}
      >
        DAYLIGHT BOOKS
      </text>
      <path d="M41 462H466l41 24H68Z" fill={`url(#${id}-dots)`} stroke="none" />
      <path d="M157 331H520V459H157Z" fill={paper} strokeWidth="3" />
      <use className="sky-wash" href={`#${id}-wash`} transform="translate(156 317) scale(3.92 1.45)" fill="var(--color-village-leaf)" opacity=".55" />
      <path d="M164 343H520M164 450H520M176 347V450M343 347V450M359 347V450" />
      <g transform="translate(183 389) scale(2.16 2.55)">
        <Books x={0} y={0} cols={12} rows={2} />
        <Books x={85} y={0} cols={12} rows={2} />
      </g>
      <path fill={ink} d="M144 320H520V333H144Z" />
      <g fill={paper}>
        <path d="M252 319h82v-16h-82zM246 302h84v-14h-84zM255 287h69v-15h-69Z" />
        <path d="M259 277h56m-62 16h73m-61 14h57m-65 4h54" strokeWidth="1.1" />
        <g className="sky-wash" fill="var(--color-village-apricot)" transform="translate(5 4) rotate(-5 288 294)">
          <path opacity=".36" d="M241 300Q236 292 251 289C268 277 291 291 311 284Q342 280 333 299Q324 310 296 304L265 308Q243 308 241 300Z" />
          <path opacity=".76" d="M249 297Q253 287 271 291C278 287 294 294 309 288Q332 285 328 295Q325 301 304 299L311 301L270 300Q245 307 249 297Z" />
          <circle cx="341" cy="300" r="4" opacity=".7" />
        </g>
        <path d="M372 318q-8 -39 10 -53v-19h13v21q19 27 7 51Z" fill="var(--paint-zenith)" />
        <use className="sky-wash" href={`#${id}-wash`} transform="translate(372 271) scale(.38 .54)" fill="var(--paint-blue)" />
        <g className="room-stems">
          <path fill="none" d="M391 294Q384 243 356 217M388 280Q374 233 401 198M390 280Q397 236 422 226" />
          <path d="M356 217Q340 218 338 202Q348 199 356 217M401 198Q400 179 415 174Q422 189 401 198M422 226Q430 212 447 216Q442 234 422 226M381 243Q374 223 380 202Q398 220 381 243M404 242Q408 215 421 205Q423 222 404 242" />
          <g className="sky-wash" fill="var(--color-village-leaf)" transform="translate(5 -4)">
            <path opacity=".36" d="M366 211Q386 195 391 220Q394 235 380 251Q365 244 366 211M414 231C419 213 457 200 452 222Q437 241 414 231M394 195Q400 158 419 176T394 195" />
            <path opacity=".8" d="M378 240Q363 197 383 214Q393 229 378 240M422 224Q446 204 444 222Q433 236 422 224M398 195Q402 174 416 180Q415 194 398 195" />
            <circle cx="397" cy="205" r="4" opacity=".55" />
            <circle cx="459" cy="213" r="3" opacity=".68" />
          </g>
        </g>
      </g>
      <Reader person="standing-reader" x={114} floor={475} height={259} />
    </>
  );
}

function Readers({ id }: { id: string }) {
  return (
    <>
      <WindowSeat id={id} />
      <path d="M28 461H381L454 481H78Z" fill={`url(#${id}-dots)`} stroke="none" />
      <g transform="translate(221 472) scale(1.96)">
        <CafeReaders />
      </g>
    </>
  );
}

function EspressoBar({ id }: { id: string }) {
  return (
    <>
      <path d="M101 72H520M101 78H520M460 80V444" strokeWidth="3" />
      <path d="M103 81h417v18H126Z" stroke="none" fill={`url(#${id}-dots)`} />
      {[148, 418].map((x) => (
        <g key={x} transform={`translate(${x} 79) scale(2.15)`}>
          <g className="cafe-pendant">
            <Pendant x={0} y={0} plate={id} />
          </g>
        </g>
      ))}
      <g textAnchor="middle" fontFamily="Georgia,serif" stroke="none" fill={ink}>
        <text x="280" y="135" fontSize="24" letterSpacing="2">
          CAFÉ DE LUNE
        </text>
        <text x="280" y="155" fontSize="10" letterSpacing="4">
          COFFEE · ROASTERS
        </text>
      </g>
      <g transform="translate(311 221)" fill={paper} strokeWidth="2.5">
        <path d="M-18 -18Q-31 -11 -28 2L-34 10 -28 11Q-29 20 -15 21L-12 36 6 30 1 -1Z" />
        <path d="M-29 -10Q-26 -34 -2 -26Q24 -25 12 5L6 17 -8 9 -9 -2 -14 2 -18 -12Z" fill={ink} />
        <path d="M-34 0h18M-32 0q0 9 7 6l2 -6" fill="none" strokeWidth="1.55" />
        <path d="M-10 23Q-35 21 -43 48L-49 91H38L31 46Q30 28 6 23L-4 38Z" />
        <path d="M-22 25 -15 48H9L14 25 18 29 16 87H-35L-28 52 -28 28Z" fill="var(--paint-apron)" />
        <path d="M12 49L5 71 -29 56 -33 66Q9 98 20 82L32 54" />
        <path
          className="sky-steam"
          d="M-47 54q-13 -9 -2 -22m7 18q-7 -9 1 -13"
          fill="none"
          strokeWidth="1.4"
        />
      </g>
      <g fill={paper}>
        <path d="M361 303V211H490V303ZM358 210H493V218H358Z" fill="var(--paint-rose)" strokeWidth="3" />
        <use className="sky-wash" href={`#${id}-wash`} transform="translate(352 205) scale(1.37 .98)" fill="var(--color-pink)" />
        {[373, 406, 439].map((x) => (
          <path
            key={x}
            transform={`translate(${x} 0)`}
            d="M0 209Q-3 206 -4 193H20Q19 209 9 209ZM19 196q16 -1 0 9M-4 257h21v11H-4ZM5 268v10M17 262h12"
          />
        ))}
        <path d="M365 223H486V249H365Z" fill={`url(#${id}-shade)`} />
        <path d="M65 309H520V450H65Z" fill="var(--paint-sage)" strokeWidth="3" />
        <path d="M52 302H520V316H52ZM58 451H520V461H58Z" fill="var(--paint-wood)" strokeWidth="3" />
        <path d="M66 317H520V338H66Z" fill={`url(#${id}-dots)`} stroke="none" />
        <path d="M79 329H250V438H79ZM263 329H434V438H263ZM449 329H519V438H449Z" fill="var(--sky-paper)" />
        <g className="sky-wash" opacity=".68">
          <use href={`#${id}-wash`} transform="translate(50 318) scale(2.3 1.37)" fill="var(--color-wash)" />
          <use href={`#${id}-wash`} transform="translate(519 306) scale(-3.2 1.51)" fill="var(--color-village-leaf)" opacity=".71" />
          <use href={`#${id}-wash`} transform="translate(381 358) scale(1.26 .89)" fill="var(--paint-blue)" opacity=".59" />
        </g>
        <path d="M88 301V223H239V301ZM80 225H246V218H80ZM89 264H240" strokeWidth="3" />
        {[0, 1, 2, 3].map((i) => (
          <g key={i} transform={`translate(${96 + i * 35} 0)`}>
            <path d="M0 260q13 -35 28 0Z" fill={i % 2 ? "var(--paint-wood)" : "var(--color-village-apricot)"} />
            <path d="M0 295l7 -15h16l6 15Z" fill={i % 2 ? "var(--paint-rose)" : "var(--paint-sage)"} />
            <path d="M10 248L7 254m11 -6 4 5M9 285h11" strokeWidth="1.3" />
          </g>
        ))}
        <path d="M93 228l26 -25m82 73 27 -27m-1 14 -13 13" strokeWidth="1" />
      </g>
      {[196, 366].map((x) => (
        <g key={x} transform={`translate(${x} 376)`}>
          <path d="M-31 1H31V11H-31Z" fill={ink} />
          <path d="M-19 13 -32 104M19 13 32 104M0 13V99M-24 71H24" strokeWidth="3.3" />
          <path d="M-38 105H32L97 115H-4Z" fill={`url(#${id}-shade)`} stroke="none" />
        </g>
      ))}
      <use href={"#" + id + "-pot"} transform="translate(81 416) scale(2.18)" />
    </>
  );
}

// Same baseline and scale as the neighboring prints. The counter recedes
// toward the window so the two ends read as one café, even on a small screen.
export const CafeAlcove = memo(function CafeAlcove() {
  const id = "room-alcove";
  const shade = "url(#room-alcove-shade)";
  const dots = "url(#room-alcove-dots)";
  return (
    <svg
      className="cafe-alcove"
      viewBox="0 0 753 520"
      stroke={ink}
      strokeWidth="2.6"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
      aria-hidden="true"
    >
      <Plates id={id} />
      <WindowSky id={id} />
      {/* Rafters, plaster corner and floorboards. */}
      <g strokeWidth="1.8">
        <path d="M0 462H753M23 480H99M192 488H294M41 498H65M478 488H565M598 497H701M124 462l-42 32m229 -32 -30 30m129 -29 22 28" />
        <path d="M2 445l322 -53 409 52M12 436l312 -51 399 49M324 115v277M30 51l294 64L662 36M324 129l390 -90" />
        <path d="M38 26l-32 33v16l52 -46M6 59l32 -34M221 17l-71 60v14l88 -72M150 91l-14 -5V73l68 -57m-68 57 14 4M371 23l128 56 20 -6V61L420 20M499 79V67L394 21m105 46 20 -6" fill={paper} />
        <path d="M150 94l-13 -7 13 -6ZM388 42l111 44 30 -8 -32 1Z" fill={shade} stroke="none" />
      </g>

      {/* The two arched windows share a narrow counter and iron stools. */}
      <g transform="translate(39 0)" fill={paper}>
        {[0, 146].map((x, i) => (
          <g key={x} transform={`translate(${x} ${i * 24}) scale(${i ? ".86 .83" : "1 1"})`}>
            <path d="M0 354V181a63 68 0 0 1 126 0v156Z" strokeWidth="3.5" />
            <path d="M7 347V181a56 61 0 0 1 112 0v151Z" fill={`url(#${id}-sky)`} />
            <g className="sky-wash" opacity=".65">
              <use href="#room-alcove-wash" transform="translate(6 122) scale(1.17 1.32)" fill="var(--paint-blue)" />
              <use href="#room-alcove-wash" transform="translate(123 204) scale(-1.27 .92)" fill="var(--color-wash)" />
              <use href="#room-alcove-wash" transform="translate(-6 267) scale(1.08 .86)" fill="var(--paint-clay)" />
            </g>
            <path d="M6 181h114v7H6ZM6 203h114v6H6Z" />
            <path d="M24 140l39 41 39 -41M63 120v61M35 181a28 26 0 0 1 56 0Z" />
            <path d="M9 297l23 -16 19 12ZM70 279l17 -11 27 14Z" fill="var(--paint-roof)" stroke="none" />
            <path d="M16 257l35 -35m-20 33 13 -13m43 32 19 -19M9 330v-33l23 -16 19 12v22h19v-36l17 -11 27 14v34" strokeWidth="1.6" fill="none" />
            <path d="M17 303h6m6 -7v10m64 -23v17m9 -13v13" strokeWidth="1.5" />
          </g>
        ))}
        <path className="cafe-birds" d="M43 250q10 -5 16 4 3 -10 14 -11m-2 -12q7 -3 11 4 3 -8 11 -9" strokeWidth="3" fill="none" />
        <g className="cafe-stars" fill="var(--paint-sun)" stroke="none">
          <path d="M72 223q0 17 12 17 -12 0 -12 17 0 -17 -12 -17 12 0 12 -17" />
          <circle cx="94" cy="220" r="3.5" />
          <circle cx="48" cy="263" r="3" />
        </g>
        <use className="sky-glint" href="#room-alcove-star" x="204" y="224" />
      </g>
      <path d="M12 350l308 -43 14 7 -312 48Z" fill="var(--paint-wood)" />
      <path d="M22 361v6l312 -47v-6M40 365v29l22 -32m153 -24v20l19 -23" />
      <path d="M42 371l278 -42v-8l-281 43Z" fill={dots} stroke="none" />
      <use href="#room-alcove-pot" transform="translate(69 304) scale(1.57)" />
      <g fill={paper}>
        <path d="M148 306h65v13h-65zM145 320h61v8h-61z" transform="rotate(-8 177 314)" fill="var(--paint-rose)" />
        <path d="M240 293h25q0 21 -12 21t-13 -21Zm25 3q18 -4 6 10l-8 1M232 314h40" fill="var(--paint-sage)" />
        <g fill="none" strokeWidth="2.6">
          <path className="sky-steam" d="M246 286q-10 -10 -2 -21t-1 -16" />
          <path className="sky-steam" d="M258 284q-6 -6 0 -15t1 -11" />
        </g>
      </g>
      {[[112, 375, 1], [224, 356, .87]].map(([x, y, size]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${size})`} strokeWidth="3.2">
          <path d="M-32 77H33l53 9H-13Z" fill={shade} stroke="none" />
          <path d="M-19 1l-12 76M19 1l12 76M-11 1l-4 68M11 1l4 68" />
          <ellipse cy="49" rx="26" ry="5" />
          <path d="M-29 -3Q0 -9 29 -3V4Q0 9 -29 4Z" fill={ink} />
        </g>
      ))}

      {/* Enamel shades on long cords, with a warm wash beneath each shade. */}
      {[[189, 52, 194, .75], [386, 28, 146, 1]].map(([x, top, y, size]) => (
        <g key={x} transform={`translate(${x} ${top})`}>
          <g className="cafe-pendant">
            <path d={`M0 0V${y - top - 57 * size}`} strokeWidth="3" />
            <g transform={`translate(0 ${y - top}) scale(${size})`}>
              <ellipse className="shop-halo" cy="36" rx="96" ry="116" fill="url(#room-alcove-glow)" stroke="none" />
              <path d="M-10 -39l4 -24H6l5 24" fill={paper} />
              <path d="M-43 1Q-4 -86 43 1Q0 24 -43 1Z" fill="var(--paint-roof)" strokeWidth="3.6" />
              <use className="sky-wash" href="#room-alcove-wash" transform="translate(-43 -44) scale(.83 .52)" fill="var(--paint-clay)" />
              <ellipse cy="2" rx="43" ry="11" fill="var(--paint-sun)" />
              <path d="M-9 -8Q0 7 9 -8" fill="var(--color-village-paper)" />
              <path d="M-27 17l-7 10M0 22v11M27 17l7 10" strokeWidth="2" />
            </g>
          </g>
        </g>
      ))}
      <g transform="translate(457 165) skewY(-6)" strokeWidth="2">
        {["FILTER COFFEE", "ESPRESSO", "FLAT WHITE", "CAFÉ LATTE", "MOCHA"].map((label, i) => (
          <g key={label} transform={`translate(0 ${i * 24})`}>
            <path d="M0 4H237v3H0Z" />
            <text x="9" y="0" fontFamily="Georgia,serif" fontWeight="bold" letterSpacing="1.8" fontSize="15" fill={ink} stroke="none">
              {label}
            </text>
            <path d="M207 -8h17m-17 5h10" strokeWidth="2.6" />
          </g>
        ))}
      </g>

      {/* Bent counter, recessed panels, and a few books for the next reader. */}
      <path d="M263 413l408 47 79 25H603l-348 -55Z" fill={dots} stroke="none" />
      <path d="M277 322l33 -12 416 27v133l-416 -45 -33 -14Z" fill="var(--paint-sage)" strokeWidth="3.4" />
      <path d="M274 406l38 13 414 43v12l-418 -46 -41 -15Z" fill="var(--paint-wood)" />
      <path d="M288 330v79m27 -71v80m11 -76v77m387 -47v87" />
      <path d="M283 329l31 18 410 32v-15l-408 -30 -33 -13Z" fill={shade} stroke="none" />
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={`translate(${333 + i * 95} ${345 + i * 7})`}>
          <path d={`M0 0l84 6v${66 + i * 3}l-84 -9Z`} fill="var(--sky-paper)" />
          <path d="M10 12v17" strokeWidth="4" />
        </g>
      ))}
      <g className="sky-wash" transform="translate(274 317) skewY(5)" opacity=".72">
        <use href="#room-alcove-wash" transform="translate(-6 5) scale(2.6 .97)" fill="var(--color-village-leaf)" opacity=".66" />
        <use href="#room-alcove-wash" transform="translate(160 13) scale(2.13 .92)" fill="var(--color-wash)" />
        <use href="#room-alcove-wash" transform="translate(472 8) scale(-1.53 1.14)" fill="var(--paint-blue)" opacity=".65" />
      </g>
      <path d="M266 321l31 -14 437 27v18l-420 -29 -48 6ZM266 321l48 10 420 24v10l-420 -27 -48 -9Z" fill="var(--paint-wood)" strokeWidth="3.2" />
      <use className="sky-wash" href="#room-alcove-wash" transform="translate(270 304) skewY(4) scale(4.43 .37)" fill="var(--color-village-apricot)" opacity=".6" />
      <g transform="translate(313 273) skewX(-21)">
        <path d="M0 0h97v49H0Z" fill={paper} />
        <g transform="translate(6 45) scale(2.2 2.6)">
          <Books x={0} y={0} cols={6} rows={1} highlight={[0, 3]} />
        </g>
      </g>
      <path d="M411 275l24 47h-42l18 -47 -2 0" fill={paper} />
      <path d="M445 313h46v14h-46Z" fill="var(--paint-rose)" />
      <path d="M442 300h53v12h-53Z" fill="var(--paint-zenith)" />
      <path d="M448 304h40m-35 14h32" strokeWidth="1.6" />

      {/* A cat dozing among the café books. */}
      <g transform="translate(78 -42) rotate(3 507 369)" strokeWidth="3">
        <g className="cafe-tail">
          <path d="M551 362Q599 348 587 393q-8 31 7 32 10 6 -1 13 -31 2 -22 -50 4 -19 -18 -13Z" fill={paper} />
          <path className="sky-wash" fill="var(--color-village-apricot)" opacity=".82" d="M557 362q42 -12 27 48l-15 -4q10 -37 -13 -33Z" />
          <path d="M572 391l12 3m-14 11 12 1" />
        </g>
        <g className="cafe-sleeper">
          <path d="M448 367q17 -59 82 -46 35 5 36 39l-8 15H451Z" fill={paper} />
          <path className="sky-wash" fill="var(--color-village-apricot)" opacity=".78"
            d="M477 339q26 -34 62 -19t29 40q-29 -6 -39 9 -25 -23 -44 -4Z" />
          <path d="M510 321l3 13m14 -12 -3 13m19 -9 -6 11" />
        </g>
        <path d="M441 369l-1 -38 18 13q10 -4 20 0l18 -13 -3 34q-2 12 -22 12h-28q-15 0 -2 -8Z" fill={paper} />
        <path className="sky-wash" fill="var(--color-village-apricot)" opacity=".72" d="M439 331l19 12 29 -12 9 2 -6 24q-17 -10 -26 6l-25 -13Z" />
        <path d="M449 359q5 5 10 0m14 0q5 5 10 0m-19 6h5l-3 3Z" />
      </g>
      <g className="cafe-bouquet">
        <path d="M703 320q-2 -30 -15 -43m17 36q0 -32 15 -43m-16 26v-35" strokeWidth="2" />
        <path d="M701 296q-16 1-20-12 18 1 20 12M709 299q4-14 18-13-5 14-18 13" fill="var(--color-village-leaf)" />
        <circle cx="686" cy="276" r="8" fill="var(--paint-rose)" />
        <circle cx="720" cy="271" r="9" fill="var(--color-village-apricot)" />
        <circle cx="704" cy="260" r="8" fill="var(--paint-roof)" />
      </g>
      <path d="M698 341q-11 -13 -3 -25l3 -12h13l2 11q8 11 -2 26Z" fill="var(--paint-sage)" />
    </svg>
  );
});

export const Interior = memo(function Interior({ cafe, right }: { cafe: boolean; right: boolean }) {
  const id = right ? "room-east" : "room-west";
  return (
    <span className="sky-print room-print" aria-hidden="true">
      <svg
        viewBox="0 0 520 520"
        stroke={ink}
        fill="none"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        focusable="false"
      >
        <Plates id={id} />
        <g strokeWidth="1.5">
          <path d="M0 462H520M21 481H151M188 489H308M354 480H448M46 498H88M358 495H465M266 501H293" />
          <path d="M93 463l-46 31m210 -31 -44 29m222 -30 -58 36" />
        </g>
        {cafe ? (
          right ? (
            <EspressoBar id={id} />
          ) : (
            <Readers id={id} />
          )
        ) : right ? (
          <BookCounter id={id} />
        ) : (
          <Bookcase id={id} />
        )}
      </svg>
    </span>
  );
});
