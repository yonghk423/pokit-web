const paths = {
  help: "M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14",
  feedback: "M6 18a9 9 0 1 1 4 2L4 22z M8 11h.1m3.9 0h.1m3.9 0h.1",
  star: "m12 2 3 6.6 7 .9-5.2 5 .95 7L12 18.2 6.2 21.5l.95-7L2 9.5l7-.9z",
  reset: "M3 11a9 9 0 1 1 2.2 7M3 4v7h7",
  pen: "m15 5 4 4M4 20l4.5-1L21 6.5 17.5 3 5 15.5z",
  bookmark: "M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z",
  search: "M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0zm-2 6 5 5",
  calendar:
    "M3 6a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v14H3z M7 3v4m10-4v4M3 10h18M8 15h2m4 0h2",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  layers: "m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  next: "m9 6 6 6-6 6",
  sparkle:
    "M10 3c1 8 2 9 9 10-7 1-8 2-9 9-1-7-2-8-9-9 7-1 8-2 9-10Zm9-2v6m-3-3h6",
  file: "M14 2H5v20h14V7zM14 2v6h5M9 12h6m-6 4h6",
  copy: "M9 8h12v13H9z M15 5V3H3v12h2",
  download: "M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5",
  share:
    "M8 10l8-5M8 14l8 5M8 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM22 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0Zm0 14a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
  screen: "M2 4h20v13H2zM12 17v4m-4 0h8",
  check: "m6 11 5 5L21 5M20 12v8H3V3h12",
  close: "m5 5 14 14m0-14L5 19",
  info: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-9-1v5m0-9v.3",
  mark: "m5 12 4 4L19 6",
};
export function Icon({
  name,
  size = 18,
  fill = false,
}: {
  name: keyof typeof paths;
  size?: number;
  fill?: boolean;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}

export function Logo() {
  return (
    <svg width="32" height="34" viewBox="0 0 32 34" aria-hidden="true">
      <path d="M2 15 16 23 30 15V23L16 31 2 23Z" fill="#4335cc" />
      <path d="M2 9 16 17 30 9V17L16 25 2 17Z" fill="#8376ff" />
      <path d="M2 9 16 1 30 9 16 17Z" fill="#5d4df4" />
    </svg>
  );
}

// A folded sheet and a yellow pencil on the cover of the brief.
export function Cover() {
  return (
    <svg aria-hidden="true" viewBox="0 0 206 138" width="184" height="124">
      <defs>
        <linearGradient id="wp-paper" x2=".3" y2="1">
          <stop stopColor="white" />
          <stop offset="1" stopColor="#e6e4ff" />
        </linearGradient>
        <linearGradient id="wp-back" x2=".3" y2="1">
          <stop stopColor="#aba3ff" />
          <stop offset="1" stopColor="#6251e6" />
        </linearGradient>
        <filter id="wp-shade" x="-50%" width="200%" y="-50%" height="220%">
          <feDropShadow
            dx="1"
            dy="6"
            stdDeviation="5"
            floodColor="#4732ae"
            floodOpacity=".23"
          />
        </filter>
      </defs>
      <g filter="url(#wp-shade)">
        <g transform="translate(46 30) rotate(-14 40 50)">
          <rect y="3" width="76" height="94" rx="9" fill="#5944cc" />
          <rect width="76" height="94" rx="9" fill="url(#wp-back)" />
        </g>
        <g transform="translate(63 13) rotate(9 40 50)">
          <rect x="1" y="4" width="79" height="100" rx="10" fill="#b2a7ff" />
          <path
            d="M10 0H58L80 22V90Q80 100 70 100H10Q0 100 0 90V10Q0 0 10 0"
            fill="url(#wp-paper)"
            stroke="white"
          />
          <path d="M58 0V15Q58 22 65 22H80" fill="#c2bcff" />
          <rect x="12" y="17" width="30" height="7" rx="3.5" fill="#6756ed" />
          {[35, 54, 73].map((y, i) => (
            <g key={y} transform={"translate(12 " + y + ")"}>
              <rect
                width="11"
                height="11"
                rx="3"
                fill={i === 2 ? "#cbc4ff" : "#9485ff"}
              />
              {i < 2 && (
                <path
                  d="m2.5 5.5 2 2 4-4"
                  fill="none"
                  stroke="white"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              )}
              <rect
                x="17"
                y="3"
                width={i === 2 ? 23 : 36}
                height="5"
                rx="2.5"
                fill="#c6c1ef"
              />
            </g>
          ))}
        </g>
        <g transform="translate(166 34) rotate(34)">
          <rect x="-8" y="-4" width="16" height="76" rx="5" fill="#e88c29" />
          <path d="M-8 8H6V70L-2 86-8 70Z" fill="#ffca45" />
          <path d="M-8 8h5v63h-5z" fill="#ffe798" />
          <path d="M-8 69 0 88 8 69 2 71-3 68Z" fill="#ffe2c0" />
          <path d="m-3 81 3 7 3-7" fill="#453679" />
          <rect x="-8" y="-5" rx="5" width="16" height="13" fill="#ff8d9d" />
          <rect x="-8" y="5" width="16" height="6" fill="#d7d6ef" />
        </g>
      </g>
      <path
        d="M28 18Q29 29 39 30Q29 31 28 42Q27 31 17 30Q27 29 28 18M184 77Q185 85 192 86Q185 87 184 95Q183 87 176 86Q183 85 184 77"
        fill="#8c7afa"
      />
      <circle cx="17" cy="70" r="3.5" fill="#ffcf5b" />
      <circle cx="153" cy="15" r="3" fill="#afa4ff" />
    </svg>
  );
}
