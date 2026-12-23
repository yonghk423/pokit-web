import { useMemo } from "react";
import { BookPreviewModal } from "@/app/[locale]/(site)/(pages)/app/library/book-preview-modal";
import type { BookPreviewLabels } from "@/app/[locale]/(site)/(pages)/app/library/book-preview-labels";
import paper from "@/app/[locale]/(site)/(pages)/app/library/library.module.css";
import { yourdayFont } from "@/lib/yourday-font";
import type { Locale } from "./copy";
import type { Entry } from "./types";
import styles from "./village.module.css";

export type Preview = { entry: Entry; trigger: HTMLButtonElement };
export type PreviewLabels = Record<Locale, BookPreviewLabels>;

export function BookStore({ entry, onPreview }: {
  entry: Entry;
  onPreview: (preview: Preview) => void;
}) {
  const store = entry.source === "yes24" ? "YES24" : "Apple Books";
  return (
    <button
      className={styles.storePreview}
      type="button"
      aria-haspopup="dialog"
      aria-label={store + " · " + entry.book.title}
      onClick={event => onPreview({ entry, trigger: event.currentTarget })}
    >
      <span>{store}</span>
    </button>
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

function previewData(entry: Entry) {
  const { source, book } = entry;
  const { itemId } = book;
  let link = "";
  let detailUrl: string | undefined;
  if (Number.isSafeInteger(itemId) && itemId > 0) {
    if (source === "yes24") {
      link = `https://www.yes24.com/product/goods/${itemId}`;
    } else {
      // Resolve the recommended edition in its original store, independent of the UI language.
      const match = /^https:\/\/books\.apple\.com\/(us|jp|tw)\/book\/(?:[^?#]*\/)?id(\d+)\/?(?:[?#].*)?$/.exec(book.link);
      if (match && match[2] === String(itemId)) {
        link = `https://books.apple.com/${match[1]}/book/id${itemId}`;
        detailUrl = `/api/library-books?operation=detail&country=${match[1]}&query=${itemId}`;
      }
    }
  }
  return {
    book: { ...book, link, coverUrl: artwork(entry) ?? "", description: "", pubDate: "", publisher: "" },
    detailUrl,
  };
}

export function VillageBookPreview({ entry, labels, locale, action, onClose }: {
  entry: Entry;
  labels: BookPreviewLabels;
  locale: Locale;
  action?: { label: string; disabled: boolean; onClick: () => void } | null;
  onClose: () => void;
}) {
  const preview = useMemo(() => previewData(entry), [entry]);
  return (
    <div className={paper.library + " " + yourdayFont.variable} data-locale={locale}>
      <BookPreviewModal
        {...preview}
        provider={entry.source}
        labels={labels}
        action={action}
        onClose={onClose}
      />
    </div>
  );
}
