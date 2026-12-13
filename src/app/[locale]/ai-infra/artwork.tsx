const paths = {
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
