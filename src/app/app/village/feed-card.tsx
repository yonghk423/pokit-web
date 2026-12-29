import { useState, type ReactNode } from "react";
import { PostText } from "./post-text";
import { translate, type Locale } from "./copy";
import { type Note } from "./types";
import { BookButton, type BookDetails, type LibraryAction } from "./book-preview";

function timeLabel(iso: string, locale: Locale, now: number) {
  const minutes = Math.max(0, Math.floor((now - Date.parse(iso)) / 60000));
  if (!Number.isFinite(minutes)) return "";
  const created = new Date(iso);
  if (created.toDateString() !== new Date(now).toDateString()) return created.toLocaleDateString(locale);
  const format = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (minutes < 1) return format.format(0, "second");
  if (minutes < 60) return format.format(-minutes, "minute");
  return format.format(-Math.floor(minutes / 60), "hour");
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
  now,
  details,
  locale,
  busy,
  locked,
  libraryAction,
  onLibraryAction,
  hidden,
  member,
  bookmarking,
  liking,
  onBookmark,
  onHeart,
  children,
}: {
  note: Note;
  now: number;
  details: BookDetails;
  locale: Locale;
  busy: boolean;
  locked: boolean;
  libraryAction: LibraryAction | null;
  onLibraryAction: () => void;
  hidden: boolean;
  member: boolean;
  bookmarking: boolean;
  liking: boolean;
  onBookmark: () => void;
  onHeart: () => void;
  children: ReactNode;
}) {
  const t = translate(locale);
  const nickname = note.nickname || t("anonymous");
  const [mountedAt] = useState(Date.now);
  const count = note.likes.toLocaleString(locale);
  const likes = t("like") + " " + count;
  return (
    <article className="village-post">
      <div className="village-byline">
        <bdi>{nickname}</bdi>
        <time dateTime={note.createdAt}>{timeLabel(note.createdAt, locale, Math.max(now, mountedAt))}</time>
      </div>
      <PostText note={note} locale={locale} hidden={hidden} />
      <div className="village-edition">
        <BookButton entry={note.entry} mine={note.mine} details={details} placement="feed" />
        {!hidden && children}
      </div>
      {note.moderated && <small>{t("moderated")}</small>}
      {hidden ? (
        <div className="village-menu">{children}</div>
      ) : (
        <div className="village-reactions">
          {!member || note.mine ? (
            <span className="village-like-count" role="img" aria-label={likes}>
              <HeartIcon />
              {count}
            </span>
          ) : (
            <button
              type="button"
              className="village-like-count"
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
          {member && !note.mine && (
            <div className="village-reaction-buttons">
              {libraryAction && (
                <>
                  <button
                    type="button"
                    disabled={libraryAction.disabled}
                    aria-haspopup={libraryAction.opensPreview ? "dialog" : undefined}
                    onClick={(event) =>
                      libraryAction.opensPreview
                        ? details.open({ entry: note.entry, trigger: event.currentTarget })
                        : onLibraryAction()
                    }
                    title={libraryAction.title}
                    aria-label={libraryAction.title}
                  >
                    {libraryAction.label}
                  </button>
                  {libraryAction.confirmation && (
                    <span className="sr-only" aria-live="polite">
                      {libraryAction.confirmation}
                    </span>
                  )}
                </>
              )}
              <button
                className="village-bookmark"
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
      )}
    </article>
  );
}
