import { useState, type ReactNode } from "react";
import { BookCoverImage } from "@/app/[locale]/(site)/(pages)/app/library/book-cover";
import { translate, type Locale } from "./copy";
import { type Entry, type Note } from "./types";
import styles from "./village.module.css";

// Match the native WebView's product URL allowlist.
function productUrl({ source, book }: Entry) {
  const { itemId, link } = book;
  if (!Number.isSafeInteger(itemId) || itemId < 1) return;
  if (source === "yes24") return `https://www.yes24.com/product/goods/${itemId}`;
  const store = /^https:\/\/books\.apple\.com\/(us|jp|tw)\/book\//.exec(link);
  if (source === "apple-books" && store)
    return `https://books.apple.com/${store[1]}/book/id${itemId}`;
}

function timeLabel(iso: string, locale: Locale, now: number) {
  const minutes = Math.max(0, Math.floor((now - Date.parse(iso)) / 60000));
  if (!Number.isFinite(minutes)) return "";
  if (minutes >= 10080) return new Date(iso).toLocaleDateString(locale);
  const format = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (minutes < 1) return format.format(0, "second");
  if (minutes < 60) return format.format(-minutes, "minute");
  if (minutes < 1440) return format.format(-Math.floor(minutes / 60), "hour");
  return format.format(-Math.floor(minutes / 1440), "day");
}

// Only catalogue artwork can be requested by the app. Never load profile URLs.
function artwork({ source, book }: Entry) {
  const url = book.coverUrl;
  if (!url && source === "yes24" && Number.isSafeInteger(book.itemId) && book.itemId > 0)
    return `https://image.yes24.com/goods/${book.itemId}/L`;
  if (!url) return;
  const allowed =
    source === "yes24"
      ? /^https:\/\/image\.yes24\.com\/goods\/\d+\//i
      : /^https:\/\/[a-z0-9.-]+\.mzstatic\.com\//i;
  return allowed.test(url) ? url : undefined;
}

export function VillageCover({ entry, placement }: {
  entry: Entry;
  placement: "feed" | "paper" | "editor";
}) {
  const cover = artwork(entry);
  const title = entry.book.title;
  const immediate = placement === "editor";
  const frame = placement === "feed" ? styles.jacket : cover ? styles.paperCover : styles.cover;
  return (
    <div className={frame} aria-hidden="true">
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
    </div>
  );
}

function HeartIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 21.7c-.7 0-1.7-.7-2.5-1.3C5.9 17.6 1.25 13.6 1.25 8.6a5.88 5.88 0 0 1 10.75-3.4 5.88 5.88 0 0 1 10.75 3.4c0 5-4.65 9-8.25 11.8-.8.6-1.8 1.3-2.5 1.3Z" />
    </svg>
  );
}

export function FeedCard({
  note,
  locale,
  month,
  busy,
  locked,
  result,
  onSave,
  bookmarking,
  liking,
  onBookmark,
  onReveal,
  onHeart,
  children,
}: {
  note: Note;
  locale: Locale;
  month: string;
  busy: boolean;
  locked: boolean;
  result?: string;
  onSave: () => void;
  bookmarking: boolean;
  liking: boolean;
  onBookmark: () => void;
  onReveal?: () => void;
  onHeart: () => void;
  children: ReactNode;
}) {
  const t = translate(locale);
  const { book, source } = note.entry;
  const href = productUrl(note.entry);
  const store = source === "yes24" ? "YES24" : "Apple Books";
  const nickname = note.nickname || t("anonymous");
  const [now] = useState(Date.now);
  const done = result === "added" || result === "exists";
  const confirmation = t(result === "added" ? "added" : "exists");
  const saveLabel = done
    ? onReveal
      ? t("reveal")
      : confirmation
    : result
      ? t("retry")
      : [t("add"), month].filter(Boolean).join(" · ");
  const count = note.likes.toLocaleString(locale);
  const likes = t("like") + " " + count;
  return (
    <article className={styles.post}>
      <div className={styles.byline}>
        <bdi>{nickname}</bdi>
        <time dateTime={note.createdAt}>
          {timeLabel(note.createdAt, locale, now)}
        </time>
      </div>
      <p className={styles.reason} dir="auto">
        {note.reason}
      </p>
      <div className={styles.edition}>
        <VillageCover entry={note.entry} placement="feed" />
        <div className={styles.details}>
          <b dir="auto">{book.title}</b>
          <div dir="auto">{book.author}</div>
          <div className={styles.metadata}>
            {href ? (
              <a href={href} aria-label={store + " · " + book.title} rel="noreferrer">
                <span>{store} <span aria-hidden="true">↗</span></span>
              </a>
            ) : (
              <span>{store}</span>
            )}
          </div>
        </div>
        {children}
      </div>
      {note.moderated && <small>{t("moderated")}</small>}
      <div className={styles.reactions}>
        {note.mine ? (
          <span className={styles.likeCount} role="img" aria-label={likes}>
            <HeartIcon />
            {count}
          </span>
        ) : (
          <button
            type="button"
            className={styles.likeCount}
            aria-label={likes}
            aria-pressed={note.liked}
            aria-busy={liking}
            disabled={busy || locked || liking}
            onClick={onHeart}
          >
            <HeartIcon />
            {count}
          </button>
        )}
        {!note.mine && (
          <div className={styles.reactionButtons}>
            <button
              type="button"
              disabled={busy || (done && !onReveal)}
              onClick={done ? onReveal : onSave}
              title={saveLabel}
              aria-label={saveLabel}
            >
              {done ? saveLabel : t(result ? "retry" : "add")}
            </button>
            {done && onReveal && <span className="sr-only" aria-live="polite">{confirmation}</span>}
            <button
              className={styles.bookmark}
              type="button"
              aria-busy={bookmarking}
              disabled={busy || bookmarking}
              aria-pressed={!!note.bookmarked}
              aria-label={t(note.bookmarked ? "unbookmark" : "bookmark")}
              onClick={onBookmark}
            >
              <svg viewBox="0 0 20 22" aria-hidden="true">
                <path d="M4.3 2.5h11.4c.65 0 1.1.42 1.1 1.1V19.7L10 15l-6.8 4.7V3.6c0-.68.45-1.1 1.1-1.1Z" />
              </svg>
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
