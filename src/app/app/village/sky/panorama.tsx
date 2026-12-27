import { memo, useState } from "react";
import Image from "next/image";
import coffeeStand from "@/assets/daylight/village/coffee-stand.webp";
import cornerFlorist from "@/assets/daylight/village/corner-florist.webp";
import { PillButton } from "@/components/pill-button";
import { Street } from "./street";
import "./panorama.css";

// The last block at the end of the street is deliberately drawn with a finer nib.
function Rooftops() {
  return (
    <svg
      className="street-distance"
      aria-hidden="true"
      viewBox="0 0 860 235"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinejoin="round"
      strokeLinecap="round"
      fill="none"
    >
      <defs>
        <pattern id="town-windows" width="22" height="32" patternUnits="userSpaceOnUse">
          <path d="M3 4h11v18H3zM3 11h11M9 4v18M1 24h16" fill="var(--sky-glass)" />
        </pattern>
        <g id="town-house" fill="var(--sky-paper)">
          <path d="M7 42 21 9H65L77 42M22 9V0h7v9M56 9V3h6v6" fill="var(--paint-roof)" />
          <path d="M4 42H80V47H4zM9 47H76V167H9z" />
          <path d="M16 48H72V141H16Z" fill="url(#town-windows)" stroke="none" />
          <path d="M7 113H78M8 119H78M17 167V136Q23 118 31 136V167M39 134H67V153H39ZM39 140H67M53 134V153" />
          <path d="M20 38V24l7 -6 7 6v14zM49 38V24l7 -6 7 6v14zM17 26l10 -10 10 10M46 26l10 -10 10 10" />
        </g>
        <g id="town-plane">
          <path d="M0 2V-58M-1 -15l-18 -22M2 -33l12 -15M-1 -27l-10 -18M-3 1H6" />
          <path
            fill="var(--paint-sage)"
            d="M-6 -21q-17 5 -17 -9q-14 -8 -3 -21q-3 -15 10 -14q6 -14 18 -8q17 -4 16 10q20 8 10 21q6 11 -7 15q-1 8 -14 6"
          />
          <path d="M0 1V-51M-1 -22l-11 -14M0 -35l9 -14M-20 -46l6 -5M-9 -60l5 -3M15 -40l6 -6M15 -34l5 -3" />
        </g>
      </defs>
      <g opacity=".56">
        <path d="M45 201V108H139V144H199V110H284V121H330V99H370V151H420V116H457V131H500V104H580V138H633V128H812V203M316 121V71H339V99M447 115V73H461V130M454 73V60M459 73l-5 -17 -6 17M545 104V88H556V104" />
        <path d="M22 201H828M91 207H278M347 212H493M661 208H811" />
      </g>
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
        <use
          key={i}
          href="#town-house"
          transform={`translate(${112 + i * 71} ${32 + ((i * 27) % 54)}) scale(1 ${1 - ((i * 27) % 54) / 167})`}
        />
      ))}
      <path d="M0 199H860M73 204H269M558 205H738M299 207h94m11 0h56" />
      {[190, 284, 353, 510, 570, 685].map((x) => (
        <use key={x} href="#town-plane" x={x} y="199" />
      ))}
    </svg>
  );
}

function Flock() {
  return (
    <g className="street-flock">
      {["", "translate(-37 13) scale(.72)", "translate(-13 28) scale(.55)"].map((pose) => (
        <g key={pose} transform={pose}>
          <path className="street-wings" d="M-15 -7Q-4 -8 0 0Q4 -10 15 -11" />
        </g>
      ))}
    </g>
  );
}

function Sky() {
  return (
    <svg
      className="street-air"
      aria-hidden="true"
      viewBox="0 0 1440 540"
      preserveAspectRatio="none"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    >
      <g className="street-clouds" strokeWidth="1.1">
        <path d="M50 178h210m-166 -7q8 -29 44 -23q26 -57 83 -10q29 -6 42 24h39M199 187h68M303 123h40M294 130h12M211 149q9 3 14 9m-20 -9l-5 0M168 128l-11 7" />
        <path d="M1085 163h76q9 -19 29 -16q22 -40 63 -1q25 -3 37 23h91M1134 175h80m18 0h46M1188 149l-12 6" />
      </g>
      <g transform="translate(404 67)">
        <Flock />
      </g>
      <g className="street-return" transform="translate(990 72) scale(-.78 .78)">
        <Flock />
      </g>
      <path d="M457 245l51 -51m-44 66 30 -30m411 42 51 -51m-58 32 27 -27" strokeWidth=".95" opacity=".65" />
      <use className="sky-glint" href="#books-star" x="520" y="137" />
      <use className="sky-glint" href="#cafe-star" x="921" y="126" />
      <g className="street-stars">
        {[165, 298, 446, 603, 779, 888, 1082, 1259].map((x, i) => (
          <use key={x} href="#books-star" className="sky-glint"
            transform={`translate(${x} ${46 + (i * 37) % 40}) scale(${0.4 + (i % 3) * 0.19})`}
            style={{ animationDelay: `-${i * 1.3}s` }} />
        ))}
      </g>
    </svg>
  );
}

// Share the flight path between the moving fold and the short trail of ink.
function PaperPlane() {
  const flight = "M 6 60 C 58 56 78 9 142 24 S 222 84 293 45 Q 346 11 396 16";
  return (
    <svg className="street-letter" viewBox="0 0 400 84" aria-hidden="true"
      fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
      <defs>
        <mask id="letter-trail">
          <path className="street-trace" d={flight} pathLength="100" stroke="white" strokeWidth="5" strokeDasharray="20 112" />
        </mask>
      </defs>
      <path d={flight} mask="url(#letter-trail)" strokeDasharray="4 5" opacity=".55" />
      <g className="street-fold" style={{ offsetPath: `path("${flight}")` }}>
        <path d="M-19 -12 19 -5 -8 13 -9 3Z" fill="var(--sky-paper)" />
        <path d="M-9 3 19 -5 -3 7 -8 13Z" fill="var(--sky-honey)" />
        <path d="M-3 7 19 -5 -2 15Z" fill="var(--sky-paper)" />
      </g>
    </svg>
  );
}

function Storefront({ cafe, label }: { cafe: boolean; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="street-lot" data-side={cafe ? 1 : 0}>
      <PillButton
        className={cafe ? "street-knock cafe-entrance" : "street-knock"}
        aria-label={label}
        aria-pressed={open}
        onClick={() => setOpen((value) => !value)}
      />
      <Street cafe={cafe} panorama />
    </div>
  );
}

export const Panorama = memo(function Panorama({ doors }: { doors: string[] }) {
  return (
    <div className="street-world">
      <div className="street-camera">
        <Sky />
        <Rooftops />
        <div className="street-paving" />
        <div className="street-florist" aria-hidden="true">
          <Image src={cornerFlorist} alt="" unoptimized loading="eager" />
        </div>
        <div className="street-kiosk" aria-hidden="true">
          <Image src={coffeeStand} alt="" unoptimized loading="eager" />
        </div>
        <PaperPlane />
        <Storefront cafe={false} label={doors[0]} />
        <Storefront cafe label={doors[1]} />
      </div>
    </div>
  );
});
