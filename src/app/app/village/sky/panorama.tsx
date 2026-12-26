import { memo } from "react";
import { Street } from "./street";
import { Pedestrians } from "./pedestrians";
import "./panorama.css";

// The last block at the end of the street is deliberately drawn with a finer nib.
function Rooftops() {
  return (
    <svg
      className="street-distance"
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
          <path d="M7 42 21 9H65L77 42M22 9V0h7v9M56 9V3h6v6" />
          <path d="M4 42H80V47H4zM9 47H76V167H9z" />
          <path d="M16 48H72V141H16Z" fill="url(#town-windows)" stroke="none" />
          <path d="M7 113H78M8 119H78M17 167V136Q23 118 31 136V167M39 134H67V153H39ZM39 140H67M53 134V153" />
          <path d="M20 38V24l7 -6 7 6v14zM49 38V24l7 -6 7 6v14zM17 26l10 -10 10 10M46 26l10 -10 10 10" />
        </g>
        <g id="town-plane">
          <path d="M0 2V-58M-1 -15l-18 -22M2 -33l12 -15M-1 -27l-10 -18M-3 1H6" />
          <path
            fill="var(--sky-paper)"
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

function Sky() {
  return (
    <svg
      className="street-air"
      viewBox="0 0 1440 540"
      preserveAspectRatio="none"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    >
      <g className="street-clouds" strokeWidth="1.1">
        <path d="M50 178h210m-166 -7q8 -29 44 -23q26 -57 83 -10q29 -6 42 24h39M199 187h68M303 123h40M294 130h12M1085 163h76q9 -19 29 -16q22 -40 63 -1q25 -3 37 23h91M1134 175h80m18 0h46" />
        <path d="M211 149q9 3 14 9m-20 -9l-5 0M1188 149l-12 6M168 128l-11 7" />
      </g>
      <g className="sky-birds" transform="translate(420 135)">
        <path d="M1 6q10 -3 14 6q3 -11 16 -11M35 40q6 -1 10 5q3 -8 11 -8M-18 62q6 -1 11 5q4 -8 10 -8" />
      </g>
      <g className="sky-birds" transform="translate(935 150)">
        <path d="M-18 42q12 -2 16 7q3 -10 14 -10M29 -2q8 -1 12 5q0 -7 10 -9" />
      </g>
      <path d="M457 245l51 -51m-44 66 30 -30m411 42 51 -51m-58 32 27 -27" strokeWidth=".95" opacity=".65" />
      <use href="#books-star" x="517" y="123" />
      <use className="sky-glint" href="#cafe-star" x="975" y="97" />
    </svg>
  );
}

export const Panorama = memo(function Panorama({ paused }: { paused: boolean }) {
  return (
    <div className="street-world" aria-hidden="true">
      <div className="street-camera">
        <Sky />
        <Rooftops />
        <div className="street-paving" />
        <div className="street-lot" data-side="0">
          <Street cafe={false} panorama />
        </div>
        <div className="street-lot" data-side="1">
          <Street cafe panorama />
        </div>
        <Pedestrians paused={paused} />
      </div>
    </div>
  );
});
