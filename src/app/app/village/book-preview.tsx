import { useEffect, useMemo, useState } from "react";
import { BookPreviewModal } from "@/app/[locale]/(site)/(pages)/app/library/book-preview-modal";
import type { BookPreviewLabels } from "@/app/[locale]/(site)/(pages)/app/library/book-preview-labels";
import paper from "@/app/[locale]/(site)/(pages)/app/library/library.module.css";
import { yourdayFont } from "@/lib/yourday-font";
import type { Locale } from "./copy";
import type { Entry } from "./types";
import { BookCoverImage } from "@/app/[locale]/(site)/(pages)/app/library/book-cover";
import { appleCountry, artwork, productUrl, type LocalEdition } from "./book-store";
import { showStoreLinks } from "./book-settings";
import styles from "./village.module.css";

export type Preview = { entry: Entry; mine?: boolean; trigger: HTMLButtonElement };
export type LibraryAction = {
  label: string;
  title: string;
  confirmation?: string;
  disabled: boolean;
};
export type PreviewLabels = Record<Locale, BookPreviewLabels>;

export type BookDetails = { label: string; open: (preview: Preview) => void };

export function VillageCover({ entry, placement }: {
  entry: Entry;
  placement: "feed" | "paper" | "editor";
}) {
  const cover = artwork(entry);
  const title = entry.book.title;
  const immediate = placement === "editor";
  const frame = placement === "feed" ? styles.jacket : cover ? styles.paperCover : styles.cover;
  return (
    <span className={frame} aria-hidden="true">
      {cover ? (
        <BookCoverImage
          key={cover}
          src={cover}
          size={immediate ? "detail" : "thumbnail"}
          immediate={immediate}
          alt={title}
        />
      ) : (
        <span dir="auto">{title}</span>
      )}
    </span>
  );
}

export function BookButton({ entry, mine, details, placement }: {
  entry: Entry;
  mine?: boolean;
  details: BookDetails;
  placement: "feed" | "paper";
}) {
  const { book } = entry;
  return (
    <button
      type="button"
      className={styles.openBook}
      aria-haspopup="dialog"
      onClick={event => details.open({ entry, mine, trigger: event.currentTarget })}
    >
      <VillageCover entry={entry} placement={placement} />
      <span className={styles.details}>
        <b dir="auto">{book.title}</b>
        <span dir="auto">{book.author}</span>
        <span className={styles.detailHint}>{details.label} <span aria-hidden="true">›</span></span>
      </span>
    </button>
  );
}

function useLocalEdition(itemId: number | undefined) {
  const [edition, setEdition] = useState<LocalEdition>();
  useEffect(() => {
    if (!showStoreLinks || !itemId || itemId < 1 || !Number.isSafeInteger(itemId)) return;
    const controller = new AbortController();
    fetch(`/api/library-books?operation=availability&query=${itemId}`, {
      cache: "no-store", signal: controller.signal,
    }).then(async response => {
      if (!response.ok) return;
      const result = await response.json();
      if (!controller.signal.aborted && result?.itemId === itemId && typeof result.country === "string") {
        setEdition({ itemId, country: result.country });
      }
    }).catch(() => {
      // Leave the link hidden. Details and saving are independent of local availability.
    });
    return () => controller.abort();
  }, [itemId]);
  return edition;
}

export function VillageBookPreview({ entry, app, labels, locale, action, onLibraryAction, onClose }: {
  entry: Entry;
  app: boolean;
  labels: BookPreviewLabels;
  locale: Locale;
  action: LibraryAction | null;
  onLibraryAction: () => void;
  onClose: () => void;
}) {
  const summary = useMemo(() => ({
    ...entry.book,
    link: "",
    coverUrl: artwork(entry) ?? "",
    description: "",
    pubDate: "",
    publisher: "",
  }), [entry]);
  const country = appleCountry(entry);
  const edition = useLocalEdition(country ? summary.itemId : undefined);
  const detailUrl = country
    ? `/api/library-books?operation=detail&country=${country}&query=${summary.itemId}`
    : undefined;
  return (
    <div className={paper.library + " " + yourdayFont.variable} data-locale={locale}>
      <BookPreviewModal
        book={summary}
        detailUrl={detailUrl}
        provider={entry.source}
        labels={labels}
        storeHref={productUrl(entry, app, edition)}
        action={action && { ...action, onClick: onLibraryAction }}
        onClose={onClose}
      />
    </div>
  );
}
