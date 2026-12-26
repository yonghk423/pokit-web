import { memo } from "react";
import { Books, Pendant, Plates } from "./street";
import { CafeReaders, Reader } from "./readers";

const ink = "currentColor";
const paper = "var(--sky-paper)";
const honey = "var(--sky-honey)";

function WindowSeat({ id }: { id: string }) {
  return (
    <>
      <path d="M37 411V208a154 154 0 0 1 308 0v203Z" fill={paper} strokeWidth="4" />
      <path d="M46 397V208a145 145 0 0 1 290 0v189Z" />
      <path
        d="M49 201H334M191 57V397M112 80L191 201 271 80M51 141L191 201 331 141M48 208H335M117 209V397M265 209V397"
        strokeWidth="3"
      />
      <g strokeWidth="1.15">
        <circle cx="231" cy="256" r="21" fill={honey} stroke="none" opacity=".7" />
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
      <path
        d="M0 80H397V90H0M0 442H392V457H0M363 91V443M172 93V443M183 93V443"
        fill={paper}
        strokeWidth="3"
      />
      <path d="M0 94H383V104H0M386 97l18 24v330h-18" stroke="none" fill={`url(#${id}-shade)`} />
      <g transform="translate(2 148) scale(2.32 2.82)" strokeWidth="1">
        <Books x={0} y={0} cols={12} rows={6} highlight={[1, 4]} />
        <Books x={81} y={0} cols={12} rows={6} highlight={[3, 8]} />
      </g>
      <g transform="translate(247 75) skewX(-14)" fill={paper}>
        <path d="M-8 0H0V395H-8ZM69 0H77V395H69Z" strokeWidth="3" />
        {Array.from({ length: 9 }, (_, i) => (
          <path key={i} d={`M0 ${i * 43 + 14}h69v6H0Z`} />
        ))}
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
        <path d="M372 318q-8 -39 10 -53v-19h13v21q19 27 7 51Z" />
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
          <Pendant x={0} y={0} />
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
        <path d="M-22 25 -15 48H9L14 25 18 29 16 87H-35L-28 52 -28 28Z" fill={ink} />
        <path d="M12 49L5 71 -29 56 -33 66Q9 98 20 82L32 54" />
        <path
          className="sky-steam"
          d="M-47 54q-13 -9 -2 -22m7 18q-7 -9 1 -13"
          fill="none"
          strokeWidth="1.4"
        />
      </g>
      <g fill={paper}>
        <path d="M361 303V211H490V303ZM358 210H493V218H358Z" strokeWidth="3" />
        {[373, 406, 439].map((x) => (
          <path
            key={x}
            transform={`translate(${x} 0)`}
            d="M0 209Q-3 206 -4 193H20Q19 209 9 209ZM19 196q16 -1 0 9M-4 257h21v11H-4ZM5 268v10M17 262h12"
          />
        ))}
        <path d="M365 223H486V249H365Z" fill={`url(#${id}-shade)`} />
        <path d="M65 309H520V450H65ZM52 302H520V316H52ZM58 451H520V461H58Z" strokeWidth="3" />
        <path d="M66 317H520V338H66Z" fill={`url(#${id}-dots)`} stroke="none" />
        <path d="M79 329H250V438H79ZM263 329H434V438H263ZM449 329H519V438H449Z" />
        <path d="M88 301V223H239V301ZM80 225H246V218H80ZM89 264H240" strokeWidth="3" />
        {[0, 1, 2, 3].map((i) => (
          <g key={i} transform={`translate(${96 + i * 35} 0)`}>
            <path d="M0 260q13 -35 28 0ZM0 295l7 -15h16l6 15Z" fill={i === 2 ? honey : paper} />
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
          <path d="M0 462H499M21 481H151M188 489H308M354 480H448M46 498H88M358 495H465M266 501H293" />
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
