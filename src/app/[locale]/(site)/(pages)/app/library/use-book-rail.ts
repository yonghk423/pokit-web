"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { LibraryBook } from "@/lib/library-shelves";

export function useBookRail<T extends HTMLElement>(books: LibraryBook[] | null) {
  const scrollRef = useRef<T>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  useEffect(() => {
    const track = scrollRef.current;
    if (!track || !books) return;
    const updateControls = () => {
      setCanPrev(track.scrollLeft > 4);
      setCanNext(track.scrollLeft + track.clientWidth < track.scrollWidth - 4);
    };
    // Changing the card count changes the rail's height. Avoid resizing it
    // again during the same ResizeObserver delivery in WebKit.
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const count = String(Math.max(1, Math.round(track.clientWidth / 172)));
        if (track.style.getPropertyValue("--book-count") !== count)
          track.style.setProperty("--book-count", count);
        updateControls();
      });
    });
    observer.observe(track);
    track.addEventListener("scroll", updateControls, { passive: true });
    updateControls();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      track.removeEventListener("scroll", updateControls);
    };
  }, [books]);

  const scrollByCard = useCallback((direction: "prev" | "next") => {
    const track = scrollRef.current;
    if (!track) return;
    const [first, second] = track.children;
    if (!first || !second) return;
    const step = second.getBoundingClientRect().left - first.getBoundingClientRect().left;
    track.scrollBy({ left: direction === "next" ? step : -step });
  }, []);

  return { scrollRef, canPrev, canNext, scrollByCard };
}
