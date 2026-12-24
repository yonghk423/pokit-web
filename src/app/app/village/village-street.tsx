import { memo, useEffect, useId, useRef } from "react";
import art from "./village.webp";
import styles from "./village-street.module.css";

// All positions use the 1200 × 400 WebP's coordinates. The sky is transparent
// so the clouds can pass behind the chimneys using a single image download.
const clouds = [
  { x: 194, y: 26, width: 132, height: 57 },
  { x: 816, y: 53, width: 73, height: 39 },
  { x: 1035, y: 71, width: 98, height: 45 },
];

function Bird() {
  return (
    <>
      <path className={styles.leftWing} d="M0 0 Q-4 -9 -13 -5" />
      <path className={styles.rightWing} d="M0 0 Q4 -9 13 -6" />
    </>
  );
}

export const VillageStreet = memo(function VillageStreet() {
  const id = useId();
  const street = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = street.current;
    if (!el || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      el.classList.toggle(styles.paused, !entry.isIntersecting);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <svg
      ref={street}
      className={styles.street}
      viewBox="0 0 1200 400"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <image id={id} href={art.src} width="1200" height="400" />
        <clipPath id={`${id}-shops`}>
          <path d="M0 40H193V83H327V40H730V94H889V35H1035V116H1133V49H1200V400H0Z" />
        </clipPath>
      </defs>
      {clouds.map(({ x, y, width, height }) => (
        <g key={x} className={styles.cloud}>
          <svg x={x} y={y} width={width} height={height} overflow="hidden">
            <use href={`#${id}`} x={-x} y={-y} />
          </svg>
        </g>
      ))}
      <g
        className={styles.birds}
        transform="translate(782 54)"
        fill="none"
        stroke="#37251b"
        strokeWidth="4"
        strokeLinecap="round"
      >
        <Bird />
        <g transform="translate(-38 13) scale(.8)">
          <Bird />
        </g>
      </g>
      <use href={`#${id}`} clipPath={`url(#${id}-shops)`} />
      <g transform="translate(777 316)">
        {/* Continue the bakery wall behind the dachshund's moving tail. */}
        <path d="M-10 -5 L-2 -4 V-2 L0 -2 L-2 3 H-10Z" fill="#ffdcc1" />
        <g className={styles.tail} fill="none" strokeLinecap="round">
          <path d="M0 0 Q-7 2 -11 -4" stroke="#341d10" strokeWidth="5.5" />
          <path d="M0 0 Q-7 2 -11 -4" stroke="#d87a12" strokeWidth="2" />
        </g>
      </g>
    </svg>
  );
});
