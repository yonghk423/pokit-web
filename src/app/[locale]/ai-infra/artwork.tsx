const paths = {
  star: "m12 2 3 6.6 7 .9-5.2 5 .95 7L12 18.2 6.2 21.5l.95-7L2 9.5l7-.9z",
  reset: "M3 11a9 9 0 1 1 2.2 7M3 4v7h7",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  next: "m9 6 6 6-6 6",
  copy: "M9 8h12v13H9z M15 5V3H3v12h2",
  download: "M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5",
  close: "m5 5 14 14m0-14L5 19",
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
