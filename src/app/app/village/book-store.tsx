import type { Entry } from "./types";
import { showStoreLinks } from "./book-settings";
import styles from "./village.module.css";

// The edition's country is independent of the reader's interface language.
export function appleCountry({ source, book: { itemId, link } }: Entry) {
  if (source !== "apple-books") return;
  const store = /^https:\/\/books\.apple\.com\/(us|jp|tw)\/book\/(?:[^?#]*\/)?id(\d+)\/?(?:[?#].*)?$/.exec(link);
  return store && store[2] === String(itemId) ? store[1] : undefined;
}

// The native app only handles canonical product URLs.
function productUrl(entry: Entry) {
  const { itemId } = entry.book;
  if (!Number.isSafeInteger(itemId) || itemId < 1) return;
  if (entry.source === "yes24") return `https://www.yes24.com/product/goods/${itemId}`;
  const country = appleCountry(entry);
  if (country) return `https://books.apple.com/${country}/book/id${itemId}`;
}

export function BookStore({ entry }: { entry: Entry }) {
  if (!showStoreLinks) return null;
  const store = entry.source === "yes24" ? "YES24" : "Apple Books";
  const href = productUrl(entry);
  if (!href) return null;
  // The native app opens top-frame link taps externally.
  return (
    <a
      className={styles.storeLink}
      href={href}
      rel="noreferrer"
      aria-label={store + " · " + entry.book.title}
    >
      <span>{store} <span aria-hidden="true">↗</span></span>
    </a>
  );
}

// Feed entries may only load catalogue artwork, never arbitrary reader URLs.
export function artwork({ source, book }: Entry) {
  const url = book.coverUrl;
  if (!url && source === "yes24" && Number.isSafeInteger(book.itemId) && book.itemId > 0)
    return `https://image.yes24.com/goods/${book.itemId}/L`;
  if (!url) return;
  const allowed = source === "yes24"
    ? /^https:\/\/image\.yes24\.com\/goods\/\d+\//i
    : /^https:\/\/[a-z0-9.-]+\.mzstatic\.com\//i;
  return allowed.test(url) ? url : undefined;
}
