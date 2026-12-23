import { useEffect, useEffectEvent, useId, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { sanitizeBookText } from "@/lib/library-book-text";
import type { LibraryBook, LibraryProvider } from "@/lib/library-shelves";
import { BookCoverImage } from "./book-cover";
import type { BookPreviewLabels } from "./book-preview-labels";
import styles from "./library.module.css";

function formatPubDate(raw: string | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (digits.length >= 6) {
    return `${digits.slice(0, 4)}.${digits.slice(4, 6)}`;
  }
  return raw;
}

export function BookPreviewModal({
  book: summary,
  provider,
  labels,
  onClose,
  promotion,
  storeHref,
  action,
  detailUrl = provider === "yes24" ? `/api/pokitstory-books?operation=detail&query=${summary.itemId}` : undefined,
}: {
  book: LibraryBook;
  provider: LibraryProvider;
  labels: BookPreviewLabels;
  onClose: () => void;
  promotion?: ReactNode;
  storeHref?: string;
  action?: { label: string; disabled?: boolean; onClick: (book: LibraryBook) => void } | null;
  detailUrl?: string;
}) {
  const { noInfo, infoError } = labels;
  const { attribution, buy } = labels.providers[provider];
  const close = useEffectEvent(onClose);
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const [book, setBook] = useState(summary);
  const [detailPending, setDetailPending] = useState(!!detailUrl && !summary.description);
  const [detailFailed, setDetailFailed] = useState(false);
  const [section, setSection] = useState<"content" | "author" | null>(null);
  const [extra, setExtra] = useState<string | null>(null);

  useEffect(() => {
    if (!detailUrl) return;
    const controller = new AbortController();
    fetch(detailUrl, { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw Error("catalogue");
        return response.json();
      })
      .then(data => {
        const detail = data?.items?.[0] as LibraryBook | undefined;
        if (controller.signal.aborted || !detail) return;
        if (detail.itemId !== summary.itemId) throw Error("edition");
        setBook({
          ...summary,
          publisher: summary.publisher || sanitizeBookText(detail.publisher),
          pubDate: summary.pubDate || detail.pubDate,
          totalPages: detail.totalPages ?? summary.totalPages,
          description: sanitizeBookText(detail.description) || summary.description,
        });
      })
      .catch(() => { if (!controller.signal.aborted) setDetailFailed(true); })
      .finally(() => { if (!controller.signal.aborted) setDetailPending(false); });
    return () => controller.abort();
  }, [detailUrl, summary]);

  useEffect(() => {
    if (!section) return;
    const controller = new AbortController();
    fetch(`/api/pokitstory-books?operation=${section}&query=${summary.itemId}`, { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!controller.signal.aborted) setExtra(sanitizeBookText(data.text) || noInfo);
      }).catch(() => { if (!controller.signal.aborted) setExtra(infoError); });
    return () => controller.abort();
  }, [section, summary.itemId, noInfo, infoError]);

  const pubLabel = formatPubDate(book.pubDate);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return (
    <div className={styles.overlay} role="presentation">
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        className="absolute inset-0"
        aria-label={labels.close}
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={styles.note}
      >
        <div className={cn(styles.noteBody, "library-scrollbar")}>
          <div className={styles.summary}>
            <div className={styles.coverSlot}>
              <BookCoverImage size="detail" immediate src={book.coverUrl} alt={book.title} />
            </div>
            <div>
              <h2 id={titleId}>{book.title}</h2>
              <p className="mt-2 text-muted">{book.author}</p>
              <p className="text-muted">
                {[book.publisher, pubLabel, book.totalPages ? `${book.totalPages}p` : null].filter(Boolean).join(" · ")}
              </p>
            </div>
          </div>
          {promotion}
          <div className={styles.description}>
            <div className={styles.noteHeader}>
              <span className={styles.marker}>{labels.detail}</span>
            </div>
            {detailPending ? (
              <div role="status" className={styles.ruled}>
                <span className="sr-only">{labels.loading}</span>
                <span aria-hidden="true" className={cn(styles.lines, styles.skeleton)} />
              </div>
            ) : <p className={styles.ruled}>{book.description || (detailFailed ? infoError : noInfo)}</p>}
          </div>
          {provider === "yes24" && (
            <div className={styles.extra}>
              <div className="flex gap-3">
                {(["content", "author"] as const).map(key => (
                  <button key={key} type="button" aria-expanded={section === key}
                    className={cn(styles.strip, styles.mint)}
                    onClick={() => { setExtra(null); setSection(section === key ? null : key); }}>
                    {key === "content" ? labels.contents : labels.author}
                    <span aria-hidden="true">{section === key ? "−" : "+"}</span>
                  </button>
                ))}
              </div>
              {section && (
                <div aria-live="polite" className={styles.ruled}>
                  {extra ?? <><span className="sr-only">{labels.loading}</span><span aria-hidden="true" className={cn(styles.lines, styles.skeleton)} /></>}
                </div>
              )}
            </div>
          )}
          <p className={styles.credit}>{attribution}</p>
        </div>

        <div className={cn(styles.actions, storeHref && styles.withStore)}>
          <button type="button" onClick={onClose} className={styles.strip}>
            {labels.close}
          </button>
          {storeHref && (
            // Village WebView handles direct taps in the top frame only.
            <a href={storeHref} rel="noreferrer" className={cn(styles.strip, styles.mint)}>
              <span>{buy}&nbsp;<span aria-hidden="true">↗</span></span>
            </a>
          )}
          {action ? (
            <button type="button" className={cn(styles.strip, styles.save)}
              disabled={action.disabled} onClick={() => action.onClick(book)}>
              <span className={styles.marker}>{action.label}</span>
            </button>
          ) : !storeHref && action === undefined && book.link ? (
            <a href={book.link} target="_blank" rel="noreferrer" className={cn(styles.strip, styles.save)}>
              <span className={styles.marker}>{buy} ↗</span>
            </a>
          ) : null}
        </div>
      </div>
    </div>
  );
}
