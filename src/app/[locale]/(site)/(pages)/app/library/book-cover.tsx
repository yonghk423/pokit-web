import Image from "next/image";
import { memo, useRef, useState } from "react";
import { useNearViewport } from "./use-near-viewport";
import styles from "./library.module.css";

type CoverSize = "lead" | "thumbnail" | "shelf" | "result" | "detail";

// The providers constrain the longest edge, not the width. Density descriptors
// keep portrait and landscape covers proportional without a Vercel optimizer.
const variants = {
  lead: { yes24: ["L", "L", "XL"], apple: [240, 440, 600] },
  wideLead: { yes24: ["L", "XL"], apple: [320, 600] },
  thumbnail: { yes24: ["S", "M", "L"], apple: [120, 200, 320] },
  shelf: { yes24: ["M", "L"], apple: [180, 320, 600] },
  result: { yes24: [], apple: [320, 600] },
  detail: { yes24: ["M", "M", "L"], apple: [120, 240, 360] },
};

function coverSources(src: string, size: keyof typeof variants) {
  const { yes24, apple } = variants[size];
  if (/^https:\/\/image\.yes24\.com\/goods\/\d+\/(?:L|XL)$/.test(src)) {
    if (!yes24.length) return;
    return yes24.map((suffix, index) => src.replace(/[^/]+$/, suffix) + ` ${index + 1}x`).join(", ");
  }
  if (/^https:\/\/[\w.-]+\.mzstatic\.com\/.*\/600x600bb\.jpg(?:\?|$)/.test(src)) {
    return apple.map((px, index) => src.replace("/600x600bb.jpg", `/${px}x${px}bb.jpg`) + ` ${index + 1}x`).join(", ");
  }
}

export const BookCoverImage = memo(function BookCoverImage({
  src, alt, size, immediate = false,
}: {
  src: string;
  alt: string;
  size: CoverSize;
  immediate?: boolean;
}) {
  const placeholder = useRef<HTMLSpanElement>(null);
  const visible = useNearViewport(placeholder, immediate);
  const [attempt, setAttempt] = useState<"variant" | "original" | "fallback" | "failed">("variant");

  if (!visible) return <span ref={placeholder} aria-hidden="true" className={styles.blankCover} />;

  const sources = attempt === "variant" ? coverSources(src, size) : undefined;
  const fallback = src.includes(".mzstatic.com/") ? src.replace("/600x600bb.jpg", "/100x100bb.jpg") : src;
  const url = attempt === "fallback" ? fallback : src;
  if (!url || attempt === "failed") return <span className={styles.missingCover}>{alt}</span>;
  const high = size === "lead" || size === "detail";
  return (
    <picture className={styles.coverPicture} key={attempt}>
      {sources && size === "lead" && (
        <source media="(min-width: 640px)" srcSet={coverSources(src, "wideLead")} />
      )}
      {sources && <source srcSet={sources} />}
      <Image
        src={url}
        alt={alt}
        width={300}
        height={420}
        loading={high ? "eager" : "lazy"}
        fetchPriority={high ? "high" : "auto"}
        decoding="async"
        onLoad={event => { event.currentTarget.dataset.loaded = "true"; }}
        onError={event => {
          if (sources && event.currentTarget.currentSrc !== src) setAttempt("original");
          else if (fallback !== url) setAttempt("fallback");
          else setAttempt("failed");
        }}
        className={styles.cover}
      />
    </picture>
  );
});
