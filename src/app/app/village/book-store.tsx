import type { Entry } from "./types";
import { showStoreLinks } from "./book-settings";

// The edition's country is independent of the reader's interface language.
export function appleCountry({ source, book: { itemId, link } }: Entry) {
  if (source !== "apple-books") return;
  const store = /^https:\/\/books\.apple\.com\/(us|jp|tw)\/book\/(?:[^?#]*\/)?id(\d+)\/?(?:[?#].*)?$/.exec(link);
  return store && store[2] === String(itemId) ? store[1] : undefined;
}

export type LocalEdition = { itemId: number; country: string };

export function productUrl(entry: Entry, app: boolean, edition?: LocalEdition) {
  if (!showStoreLinks) return;
  const { itemId } = entry.book;
  if (!Number.isSafeInteger(itemId) || itemId < 1) return;
  if (entry.source === "yes24") return `https://www.yes24.com/product/goods/${itemId}`;
  if (!appleCountry(entry) || edition?.itemId !== itemId) return;
  const { country } = edition;
  if (!/^[a-z]{2}$/.test(country) || country === "xx") return;
  // The current app only accepts direct product links for these three storefronts.
  if (app && !/^(us|jp|tw)$/.test(country)) return;
  return `https://books.apple.com/${country}/book/id${itemId}`;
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
