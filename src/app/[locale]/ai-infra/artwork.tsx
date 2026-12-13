const paths = {
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5",
  moon: "M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z",
  star: "m12 2 3 6.6 7 .9-5.2 5 .95 7L12 18.2 6.2 21.5l.95-7L2 9.5l7-.9z",
  next: "m9 6 6 6-6 6",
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
