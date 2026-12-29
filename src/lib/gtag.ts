export const GA_MEASUREMENT_ID =
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? "";

declare global {
  interface Window {
    gtag?: (
      command: "config" | "event" | "js" | "set",
      targetId: string | Date,
      config?: Record<string, unknown>,
    ) => void;
    dataLayer?: unknown[];
  }
}

let trackingStore = false;
function trackStoreClick(event: MouseEvent) {
  if (!(event.target instanceof Element)) return;
  const anchor = event.target.closest("a");
  if (!anchor || !/^https:\/\/apps\.apple\.com\/[^?#]+\/id6762331629(?:[?#]|$)/.test(anchor.href)) return;
  window.gtag?.("event", "daylight_store_click", { send_to: GA_MEASUREMENT_ID });
}

export function pageview(url: string, referrer: string) {
  if (!GA_MEASUREMENT_ID || typeof window === "undefined" || typeof window.gtag !== "function") return;

  if (!trackingStore) {
    document.addEventListener("click", trackStoreClick, true);
    trackingStore = true;
  }
  window.gtag("event", "page_view", {
    send_to: GA_MEASUREMENT_ID,
    page_location: url,
    page_title: document.title,
    page_referrer: referrer,
  });
}

/** Measures promotional link clicks, not App Store installs. */
export function trackAppPromotion(placement: string, destination: "store" | "try" | "intro", locale: string) {
  if (!GA_MEASUREMENT_ID || typeof window === "undefined" || typeof window.gtag !== "function") return;
  window.gtag("event", "app_promotion_click", { placement, destination, app_locale: locale });
}

export function trackLibraryQuestion(topic: string, locale: string) {
  if (!GA_MEASUREMENT_ID || typeof window === "undefined" || typeof window.gtag !== "function") return;
  window.gtag("event", "library_guide_question", { topic, app_locale: locale });
}
