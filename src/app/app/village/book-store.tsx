import { useEffect, useState } from "react";
import type { Entry, Note } from "./types";
import { allowLibrarySave, showStoreLinks } from "./book-settings";

// The edition's country is independent of the reader's interface language.
export function appleCountry({ source, book: { itemId, link } }: Entry) {
  if (source !== "apple-books") return;
  const store = /^https:\/\/books\.apple\.com\/(us|jp|tw)\/book\/(?:[^?#]*\/)?id(\d+)\/?(?:[?#].*)?$/.exec(link);
  return store && store[2] === String(itemId) ? store[1] : undefined;
}

export type LocalEdition = { itemId: number; country: string };

async function checkEditions(ids: number[], app: boolean, signal: AbortSignal): Promise<LocalEdition[]> {
  const operation = app ? "app-availability" : "availability";
  try {
    const response = await fetch(`/api/library-books?operation=${operation}&query=${ids.join(",")}`, {
      cache: "no-store", signal,
    });
    if (!response.ok) return [];
    const result = await response.json();
    const items = app ? result?.items : [result];
    if (!Array.isArray(items)) return [];
    return items.filter(item => ids.includes(item?.itemId) && typeof item.country === "string");
  } catch {
    return [];
  }
}

// One decision per edition, shared by every card and the open preview.
export function useLocalEditions(app: boolean, posts: Note[], preview?: Entry) {
  const ids = new Set<number>();
  function include(entry: Entry) {
    const { itemId } = entry.book;
    if (Number.isSafeInteger(itemId) && itemId > 0 && appleCountry(entry)) ids.add(itemId);
  }
  if (app && allowLibrarySave) {
    for (const note of posts) if (!note.mine) include(note.entry);
  }
  if (preview && showStoreLinks) include(preview);
  const query = [...ids].join(",");
  const [checked, setChecked] = useState<{ app: boolean; query: string; editions: Map<number, LocalEdition> }>();
  // Discard the last result on a scope change, including closing a web preview.
  if (checked && (checked.app !== app || checked.query !== query)) setChecked(undefined);
  useEffect(() => {
    if (!query) return;
    const controller = new AbortController();
    const list = query.split(",").map(Number);
    const batches = [];
    for (let i = 0; i < list.length; i += 20) {
      batches.push(checkEditions(list.slice(i, i + 20), app, controller.signal));
    }
    Promise.all(batches).then(results => {
      if (controller.signal.aborted) return;
      const editions = new Map(results.flat().map(item => [item.itemId, item]));
      setChecked({ app, query, editions });
    });
    return () => controller.abort();
  }, [app, query]);
  return checked?.app === app && checked.query === query ? checked.editions : undefined;
}

export function productUrl(entry: Entry, app: boolean, edition?: LocalEdition) {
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
