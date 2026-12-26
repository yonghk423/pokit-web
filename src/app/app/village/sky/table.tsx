import { memo } from "react";

const paper = "var(--sky-paper)";
const gold = "var(--sky-honey)";
const ink = "currentColor";
const sequence = (n: number) => Array.from({ length: n }, (_, i) => i);

export const Coffee = memo(function Coffee() {
  return (
    <svg
      className="sky-table-object"
      aria-hidden="true"
      viewBox="0 0 420 200"
      fill="none"
      stroke={ink}
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <ellipse cx="238" cy="151" rx="144" ry="40" fill="url(#cafe-dots)" stroke="none" />
      <path d="M73 117Q82 179 213 184Q327 181 341 122" fill={paper} />
      <ellipse cx="207" cy="118" rx="134" ry="61" fill={paper} />
      <ellipse cx="207" cy="118" rx="126" ry="56" strokeWidth="1.15" />
      <ellipse cx="206" cy="124" rx="84" ry="36" fill="url(#cafe-dots)" strokeWidth="1" />
      <path
        d="M269 66C348 31 324 107 293 110L258 117V105C323 97 324 45 271 82Z"
        fill={paper}
        strokeWidth="3"
      />
      <path d="M294 61C334 53 310 108 277 108M107 135Q124 154 167 159M180 165q39 8 84 -4" strokeWidth="1.2" />
      <path d="M151 118L154 132C164 147 219 151 245 133L248 122Z" fill={paper} />
      <path d="M119 55C120 119 146 137 197 139C252 139 272 117 279 55" fill={paper} strokeWidth="2.75" />
      <path d="M121 68C147 102 259 105 277 68L276 78C246 111 147 110 123 75Z" fill={ink} />
      <path
        d="M128 88C151 111 245 118 274 84M140 112Q153 132 188 132M137 98l8 12m1 -8 10 14m-1 -12 6 8M265 96Q260 113 242 123"
        strokeWidth="1.45"
      />
      <ellipse cx="199" cy="55" rx="80" ry="34" fill={paper} strokeWidth="2.8" />
      <ellipse cx="199" cy="55" rx="74" ry="29" strokeWidth="1.35" />
      <ellipse cx="199" cy="59" rx="71" ry="24" fill={gold} strokeWidth="1.7" />
      <g className="sky-crema" transform="translate(199 58) scale(1 .36)" fill={paper} stroke="none">
        <g transform="rotate(-23)">
          {sequence(6).map((i) => (
            <path
              key={i}
              transform={"translate(0 " + (31 - i * 9) + ") scale(" + (1 - i * 0.112) + ")"}
              d="M0 14Q-58 15 -48 -27Q-28 -5 0 7Q28 -5 48 -27Q58 15 0 14"
            />
          ))}
          <path d="M-2 47L-3 -19C-39 -41 -12 -57 0 -44C18 -60 34 -39 3 -19L2 50Z" />
        </g>
      </g>
      <g className="sky-vapour" strokeWidth="1.6">
        <path d="M197 17C212 -12 153 -20 187 -59C195 -68 195 -76 192 -81" />
        <path d="M213 9C218 -6 183 -14 205 -41M191 -11Q201 -3 198 3" />
      </g>
      <g transform="translate(292 144) rotate(-15)">
        <path d="M-66 -8Q-48 -18 -35 -9L-23 -3H62Q79 1 62 6L-24 3Q-47 21 -65 10Q-79 1 -66 -8Z" fill={paper} />
        <path d="M-65 3Q-56 13 -42 4M-18 0H57M-59 -5L-47 -7" strokeWidth="1.5" />
      </g>
    </svg>
  );
});

export function Lamp() {
  return (
    <svg
      className="sky-lamp"
      aria-hidden="true"
      viewBox="0 0 100 145"
      fill="var(--sky-paper)"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinejoin="round"
    >
      <path d="M49 -40V87M53 -40V87" />
      <path d="M39 91V78H62V91" fill="currentColor" />
      <path d="M7 116Q10 107 30 99L38 87H63L70 99Q90 107 93 116Z" />
      <path d="M9 113Q42 105 91 113M65 99l15 7M33 101l6 -4M43 92H57" />
      <ellipse cx="50" cy="117" rx="44" ry="7" fill="var(--sky-paper)" />
      <path d="M41 116C42 131 59 131 60 116Z" fill="var(--village-surface)" />
      <path d="M27 129l-6 6M75 129l6 6M50 133v9" />
      <g className="sky-wash" fill="var(--color-village-apricot)" transform="translate(4 3) rotate(-4 50 117)">
        <path opacity=".32" d="M3 118Q7 112 23 112T52 107Q66 104 76 110T96 112Q104 116 89 122L71 124Q60 130 47 126L29 124Q-3 127 3 118Z" />
        <path opacity=".7" d="M14 118Q21 113 40 114Q44 110 52 112C65 107 80 115 91 114Q95 119 83 119L87 120C73 120 66 124 55 121Q38 126 26 120L11 121Z" />
        <path opacity=".5" d="M21 118Q22 126 31 126Q33 132 29 133C25 134 26 128 23 127Q15 126 21 118Z" />
        <circle cx="79" cy="126" r="2.5" opacity=".64" />
      </g>
    </svg>
  );
}
