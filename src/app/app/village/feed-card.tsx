import { useState, type ReactNode } from "react";
import { BookCoverImage } from "@/app/[locale]/(site)/(pages)/app/library/book-cover";
import { translate, type Locale } from "./copy";
import { type Entry, type Note } from "./types";
import { initial } from "./validation";
import styles from "./village.module.css";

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

export function FeedCard({
  note,
  locale,
  month,
  busy,
  locked,
  result,
  onSave,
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
  onReveal?: () => void;
  onHeart: () => void;
  children: ReactNode;
}) {
  const t = translate(locale);
  const { book, source } = note.entry;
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
  const likes = t("like") + " " + note.likes.toLocaleString(locale);
  return (
    <article className={styles.post}>
      <div className={styles.byline}>
        <span className={styles.initial} aria-hidden="true">
          {initial(nickname)}
        </span>
        <div>
          <bdi>{nickname}</bdi>
          <time dateTime={note.createdAt}>
            {timeLabel(note.createdAt, locale, now)}
          </time>
        </div>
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
            <span>{source === "yes24" ? "YES24" : "Apple Books"}</span>
            {!!book.totalPages && book.totalPages > 0 && (
              <span>
                {book.totalPages.toLocaleString(locale)}
                {t("pages")}
              </span>
            )}
            {!note.mine && (
              <button
                className={styles.bookmark}
                type="button"
                disabled={busy || (done && !onReveal)}
                data-saved={done}
                onClick={done ? onReveal : onSave}
                title={saveLabel}
              >
                <span className="sr-only">{saveLabel}</span>
                <svg viewBox="0 0 20 22" aria-hidden="true">
                  <path d="M4.3 2.5h11.4c.65 0 1.1.42 1.1 1.1V19.7L10 15l-6.8 4.7V3.6c0-.68.45-1.1 1.1-1.1Z" />
                </svg>
              </button>
            )}
          </div>
        </div>
        {!note.mine && children}
      </div>
      {note.moderated && <small>{t("moderated")}</small>}
      <div className={styles.reactions}>
        <span>{likes}</span>
        {note.mine ? (
          children
        ) : (
          <>
            {done && <span aria-live="polite">{confirmation}</span>}
            <button
              type="button"
              className={styles.heart}
              aria-label={likes}
              aria-pressed={note.liked}
              disabled={busy || locked}
              onClick={onHeart}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 21.7c-.7 0-1.7-.7-2.5-1.3C5.9 17.6 1.25 13.6 1.25 8.6a5.88 5.88 0 0 1 10.75-3.4 5.88 5.88 0 0 1 10.75 3.4c0 5-4.65 9-8.25 11.8-.8.6-1.8 1.3-2.5 1.3Z" />
              </svg>
            </button>
          </>
        )}
      </div>
    </article>
  );
}
