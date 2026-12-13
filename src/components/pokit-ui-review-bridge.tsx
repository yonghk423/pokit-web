"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

export function PokitUiReviewBridge() {
  const pathname = usePathname();
  useEffect(() => {
    if (window.parent === window) return;
    let dispose: (() => void) | undefined;
    let cancelled = false;
    void import("@/lib/ai/ui-pin-bridge").then(({ connectUiPins }) => {
      if (cancelled) return;
      const bridge = connectUiPins("site");
      if (!bridge) return;
      dispose = bridge.dispose;
      bridge.ready();
    });
    return () => {
      cancelled = true;
      dispose?.();
    };
  }, [pathname]);
  return null;
}
