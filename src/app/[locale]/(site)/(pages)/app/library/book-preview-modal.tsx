import { useEffect, useEffectEvent, useId, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { sanitizeBookText } from "@/lib/library-book-text";
import type { LibraryBook, LibraryProvider } from "@/lib/library-shelves";
import { BookCoverImage } from "./book-cover";
import type { BookPreviewLabels } from "./book-preview-labels";
import "./library.css";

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
  openStoreInNewTab,
  action,
  detailUrl = provider === "yes24" ? `/api/pokitstory-books?operation=detail&query=${summary.itemId}` : undefined,
}: {
  book: LibraryBook;
  provider: LibraryProvider;
  labels: BookPreviewLabels;
  onClose: () => void;
  promotion?: ReactNode;
  storeHref?: string;
  openStoreInNewTab?: boolean;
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
    const trigger = document.activeElement;
    const panel = panelRef.current;
    document.body.style.overflow = "hidden";
    panel?.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
      if (event.key !== "Tab" || !panel) return;
      const controls = Array.from(panel.querySelectorAll<HTMLElement>(
        'button:not(:disabled), a[href], [tabindex="0"]',
      )).filter(node => node.getClientRects().length > 0);
      const first = controls[0], last = controls.at(-1);
      if (!first || !last) return;
      if (event.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  return (
    <div className="library-overlay" role="presentation">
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
        className="library-note"
      >
        <div className={cn("library-note-body", "library-scrollbar")} tabIndex={0} role="region" aria-label={labels.detail}>
          <div className="library-summary">
            <div className="library-cover-slot">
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
          <div className="library-description">
            <div className="library-note-header">
              <span className="library-marker">{labels.detail}</span>
            </div>
            {detailPending ? (
              <div role="status" className="library-ruled">
                <span className="sr-only">{labels.loading}</span>
                <span aria-hidden="true" className={cn("library-lines", "library-skeleton")} />
              </div>
            ) : <p className="library-ruled">{book.description || (detailFailed ? infoError : noInfo)}</p>}
          </div>
          {provider === "yes24" && (
            <div className="library-extra">
              <div className="flex gap-3">
                {(["content", "author"] as const).map(key => (
                  <button key={key} type="button" aria-expanded={section === key}
                    className={cn("library-strip", "library-mint")}
                    onClick={() => { setExtra(null); setSection(section === key ? null : key); }}>
                    {key === "content" ? labels.contents : labels.author}
                    <span aria-hidden="true">{section === key ? "−" : "+"}</span>
                  </button>
                ))}
              </div>
              {section && (
                <div aria-live="polite" className="library-ruled">
                  {extra ?? <><span className="sr-only">{labels.loading}</span><span aria-hidden="true" className={cn("library-lines", "library-skeleton")} /></>}
                </div>
              )}
            </div>
          )}
          <p className="library-credit">{attribution}</p>
        </div>

        <div className={cn("library-actions", storeHref && "library-with-store")}>
          <button type="button" onClick={onClose} className="library-strip">
            {labels.close}
          </button>
          {storeHref && (
            // Village WebView handles direct taps in the top frame only.
            <a href={storeHref} target={openStoreInNewTab ? "_blank" : undefined} rel="noreferrer" className={cn("library-strip", "library-mint")}>
              <span>{buy}&nbsp;<span aria-hidden="true">↗</span></span>
            </a>
          )}
          {action ? (
            <button type="button" className={cn("library-strip", "library-save")}
              disabled={action.disabled} onClick={() => action.onClick(book)}>
              <span className="library-marker">{action.label}</span>
            </button>
          ) : !storeHref && action === undefined && book.link ? (
            <a href={book.link} target="_blank" rel="noreferrer" className={cn("library-strip", "library-save")}>
              <span className="library-marker">{buy} ↗</span>
            </a>
          ) : null}
        </div>
      </div>
    </div>
  );
}
