import { isCafePose, poses } from "@/lib/village-poses";
import { drinks, type Activity } from "./room";

// Keep only the local seat in this browsing tab. Never cache names, visitor
// lists, live tickets or the choice to share a nickname.
const seatKey = "village.cafe.seat.v1";
const tabKey = "village.cafe.open.v1";

export function readSeat(): Activity {
  try {
    const raw = sessionStorage.getItem(seatKey);
    if (!raw)
      return { pose: Math.floor(Math.random() * poses.length), drink: -1 };
    const { pose, drink } = JSON.parse(raw);
    if (
      isCafePose(pose) &&
      Number.isInteger(drink) &&
      drink >= -1 &&
      drink < drinks.length
    )
      return { pose, drink };
  } catch {
    /* Storage may be disabled or stale. */
  }
  return { pose: 1, drink: -1 };
}

export function rememberSeat({ pose, drink }: Activity) {
  try {
    sessionStorage.setItem(seatKey, JSON.stringify({ pose, drink }));
  } catch {
    /* In-memory state still works in private WebViews. */
  }
}

export function rememberTab(open: boolean) {
  try {
    sessionStorage.setItem(tabKey, open ? "1" : "0");
  } catch {
    /* Keep navigation available without storage. */
  }
}

export function restoreTab(defaultOpen: boolean) {
  try {
    const navigation = performance.getEntriesByType("navigation")[0] as
      | PerformanceNavigationTiming
      | undefined;
    if (navigation?.type === "reload") {
      const last = sessionStorage.getItem(tabKey);
      if (last === "1" || last === "0") return last === "1";
    }
  } catch {
    /* Direct links also work without session storage. */
  }
  return defaultOpen;
}
