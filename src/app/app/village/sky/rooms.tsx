"use client";
import { BookLoading } from "@/components/daylight-book";

import { isCuratedBook } from "@/lib/library-curation";
import { type ReactNode, useEffect, useState } from "react";
import { PillButton, PillLink } from "@/components/pill-button";
import { BookCoverImage } from "@/app/[locale]/(site)/(pages)/app/library/book-cover";
import { useBookRail } from "@/app/[locale]/(site)/(pages)/app/library/use-book-rail";
import type { Locale } from "@/i18n/config";
import { sanitizeBookText } from "@/lib/library-book-text";
import type { LibraryBook } from "@/lib/library-shelves";
import { appleCountry, artwork } from "../book-store";
import type { Entry, Note } from "../types";
import { type CafeStart, cafeUrl, shelf, shopUrl, villageUrl } from "./shelf";
import { CafeAudio } from "./cafe-audio";
import { cafeCopy } from "./cafe-copy";
import "./rooms.css";
import "./cafe.css";
import "./rooms-web.css";

export const edition = (entry: Entry) => entry.source + ":" + entry.book.itemId;
type Place = "square" | "cafe";
type Options = {
  available: boolean;
  embedded?: boolean;
  onOpenLibrary?: () => void;
  wide: boolean;
  locale: Locale;
  monitor: boolean;
  cafe?: CafeStart;
};

export function useRooms({ available, wide, locale, monitor, cafe, onOpenLibrary, embedded = false }: Options) {
  const shop = shopUrl(locale, monitor);
  const [place, setPlace] = useState<Place>(cafe ? "cafe" : "square");
  const [book, setBook] = useState(cafe?.book);
  const [page, setPage] = useState(cafe?.page ?? 0);
  const room = available ? (embedded ? "cafe" : place) : undefined;

  function go(next: Place | "shop", selection?: Entry) {
    // A full navigation applies the destination’s document policy.
    if (next === "shop") {
      if (embedded) return onOpenLibrary?.();
      return window.location.assign(shop);
    }
    if (next === "cafe" && selection) {
      if (!book || edition(selection) !== edition(book)) {
        setPage(0);
      }
      setBook(selection);
    }
    setPlace(next);
    requestAnimationFrame(() => {
      const heading = document.getElementById("village-room");
      if (!heading) return;
      heading.focus({ preventScroll: true });
      if (embedded) return window.scrollTo(0, 0);
      const top = heading.getBoundingClientRect().top;
      if (wide && top + scrollY < innerHeight * 0.55) window.scrollTo(0, 0);
      else if (top < 40 || top > innerHeight * 0.48) heading.scrollIntoView({ block: "start" });
    });
  }
  function visible(posts: Note[], includeModerated = false) {
    if (room === "cafe")
      return posts.filter(
        (note) => (includeModerated || !note.moderated) && (!book || edition(book) === edition(note.entry)),
      );
    return posts;
  }
  return {
    room,
    embedded,
    wide,
    book,
    page,
    setPage,
    go,
    visible,
    shop,
    home: villageUrl(monitor),
    clearBook: () => setBook(undefined),
  };
}
export type Rooms = ReturnType<typeof useRooms>;

function useCatalogue(url: string, itemId?: number) {
  const [data, setData] = useState<LibraryBook[]>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      if (!url) throw Error();
      const response = await fetch(url, {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]),
      });
      if (!response.ok) throw Error();
      const { items } = await response.json();
      if (!Array.isArray(items)) throw Error();
      const books = items.filter(
        (b: LibraryBook) =>
          Number.isSafeInteger(b?.itemId) &&
          b.itemId > 0 &&
          (itemId === undefined || b.itemId === itemId) &&
          typeof b.title === "string" &&
          b.title.trim() &&
          typeof b.link === "string",
      );
      if (!books.length) throw Error();
      if (!controller.signal.aborted) setData(books);
    }
    void load().catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [url, itemId, attempt]);
  return {
    data,
    failed,
    retry() {
      setFailed(false);
      setAttempt(attempt + 1);
    },
  };
}

export function Pending({ locale, request }: { locale: Locale; request: ReturnType<typeof useCatalogue> }) {
  const t = shelf[locale];
  if (!request.failed) return <BookLoading className="room-pending" label={t.loading} />;
  return (
    <div className="room-pending" role="status">
      {t.error}{" "}
      <button type="button" onClick={request.retry}>
        {t.retry}
      </button>
    </div>
  );
}

export function Cover({ entry }: { entry: Entry }) {
  const url = artwork(entry);
  return (
    <span className="room-artwork" aria-hidden="true">
      {url ? (
        <BookCoverImage size="shelf" key={url} immediate src={url} alt={entry.book.title} />
      ) : (
        <span className="library-missing-cover">{entry.book.title}</span>
      )}
    </span>
  );
}

export function useWindowBooks(locale: Locale) {
  const korean = locale === "ko";
  const query = korean ? "bestsellerRealtime" : locale === "zh-TW" ? "topfreeebooks" : "toppaidebooks";
  const request = useCatalogue(
    (korean ? "/api/pokitstory-books" : "/api/library-books") +
      "?operation=chart&locale=" +
      locale +
      "&query=" +
      query,
  );
  const curated = request.data?.filter(isCuratedBook);
  const picks = curated?.length ? curated : request.data;
  return { request, picks, korean };
}

function BookWindow({ state, locale }: { state: Rooms; locale: Locale }) {
  const t = shelf[locale];
  const { request, picks, korean } = useWindowBooks(locale);
  const { scrollRef, canPrev, canNext, scrollByCard } = useBookRail<HTMLDivElement>(
    state.wide ? (request.data ?? null) : null,
  );
  const browse = state.embedded ? null : (
    <a className="room-find" href={state.shop}>
      {t.find} →
    </a>
  );
  return (
    <>
      {state.wide && (
        <div className="room-rail-header">
          {browse}
          {(canPrev || canNext) && (
            <div className="room-rail-controls">
              <PillButton aria-label={t.prevBooks} disabled={!canPrev} onClick={() => scrollByCard("prev")}>
                ←
              </PillButton>
              <PillButton aria-label={t.nextBooks} disabled={!canNext} onClick={() => scrollByCard("next")}>
                →
              </PillButton>
            </div>
          )}
        </div>
      )}
      <div ref={scrollRef} className="book-rail scrollbar-hide">
        {picks ? (
          picks.slice(0, state.wide ? 30 : 3).map((book) => {
            const entry: Entry = { source: korean ? "yes24" : "apple-books", book };
            return (
              <button
                className="room-cover"
                key={book.itemId}
                type="button"
                onClick={() => state.go("cafe", entry)}
              >
                <Cover entry={entry} />
                <strong dir="auto">{sanitizeBookText(book.title)}</strong>
                <small dir="auto">{book.author}</small>
              </button>
            );
          })
        ) : (
          <Pending locale={locale} request={request} />
        )}
      </div>
      {!state.wide && browse}
    </>
  );
}

// Keep words together while splitting a catalogue description into pages.
function paragraphs(text: string, locale: Locale) {
  const parts: string[] = [];
  const size = locale === "en" ? 235 : 135;
  let line = "";
  for (const word of text.match(/\S+\s*/gu) ?? []) {
    if (line && line.length + word.length > size) {
      parts.push(line.trim());
      line = "";
    }
    line += word;
    while (line.length > size) {
      const chars = Array.from(line);
      parts.push(chars.slice(0, size).join(""));
      line = chars.slice(size).join("");
    }
  }
  if (line.trim()) parts.push(line.trim());
  return parts;
}

type DeskProps = {
  state: Rooms;
  locale: Locale;
  posts: Note[];
  reviewsPending: boolean;
  scope?: "feed" | "mine" | "bookmarks" | "hidden";
  picker?: { toggle: () => void; label: string; expanded?: boolean };
  reviewAccess?: ReactNode;
  write?: (entry: Entry) => void;
  disabled?: boolean;
};

// Read-only views can point to the appropriate writing surface. Only an
// authenticated desk supplies the callbacks that actually open an editor.
function ReviewAction({ locale, entry, write, picker, reviewAccess, disabled }:
  Pick<DeskProps, "locale" | "write" | "picker" | "reviewAccess" | "disabled"> & { entry?: Entry }
) {
  const t = shelf[locale];
  const pen = (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="m4 15 12-12a2.8 2.8 0 0 1 4 4L8 19l-6 2zM14 5l4 4m-5 12h8" />
    </svg>
  );
  if (reviewAccess) return reviewAccess;
  if (entry ? !write : !picker) return null;
  return (
    <PillButton
      className="room-write"
      disabled={disabled || (!!entry && !entry.book.title)}
      aria-expanded={picker?.expanded}
      aria-controls={picker?.expanded ? "review-book-picker" : undefined}
      onClick={() => entry ? write?.(entry) : picker?.toggle()}
    >
      {pen}{picker?.label ?? t.review}
    </PillButton>
  );
}

function ReadingInvite({ href, locale }: { href: string; locale: Locale }) {
  const t = cafeCopy[locale];
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState("");

  async function copy() {
    const url = new URL(href, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setManual("");
    } catch {
      setManual(url);
    }
  }
  return (
    <>
      <PillButton onClick={copy} aria-live="polite">
        {copied ? t.copied : t.invite}
      </PillButton>
      {manual && (
        <input
          className="w-full border p-2"
          aria-label={t.invite}
          value={manual}
          readOnly
          onFocus={(event) => event.currentTarget.select()}
        />
      )}
    </>
  );
}

// An edition keeps its original storefront even when the interface language changes.
export function editionLocale(entry: Entry): Locale | undefined {
  if (entry.source === "yes24") return "ko";
  const country = appleCountry(entry);
  if (country === "us") return "en";
  if (country === "jp") return "ja";
  if (country === "tw") return "zh-TW";
}

function CafeBook({
  entry,
  state,
  locale,
  write,
  reviewAccess,
  disabled,
}: Pick<DeskProps, "locale" | "state" | "write" | "reviewAccess" | "disabled"> & { entry: Entry }) {
  const t = shelf[locale];
  const country = appleCountry(entry);
  const endpoint =
    entry.source === "yes24"
      ? "/api/pokitstory-books?operation=detail"
      : country
        ? "/api/library-books?operation=detail&country=" + country
        : "";
  const request = useCatalogue(endpoint && endpoint + "&query=" + entry.book.itemId, entry.book.itemId);
  const detail = request.data?.[0];
  const selected = detail ? { source: entry.source, book: detail } : entry;
  // Keep the page breaks and storefront identical for readers with different UI languages.
  const bookLocale = editionLocale(entry);
  const pages = paragraphs(sanitizeBookText(detail?.description ?? "") || t.missing, bookLocale ?? locale);
  const page = Math.min(state.page, pages.length - 1);
  const invite = !state.embedded && detail && bookLocale
    ? cafeUrl(bookLocale, false, entry.book.itemId, page)
    : undefined;
  return (
    <>
      <div className="room-reading">
        <div className="room-page">
          <div className="room-front">
            {selected.book.title && (
              <>
                <Cover entry={selected} />
                <h2 dir="auto">{sanitizeBookText(selected.book.title)}</h2>
                <small dir="auto">{selected.book.author}</small>
              </>
            )}
          </div>
          <div className="room-copy">
            <small>
              {entry.source === "yes24" ? "YES24" : "Apple Books"} · {t.description}
            </small>
            {detail ? (
              <>
                <div aria-live="polite" aria-atomic="true">
                  <p key={page}>{pages[page]}</p>
                </div>
                {pages.length > 1 && (
                  <div className="room-pages">
                    <button
                      type="button"
                      aria-disabled={!page}
                      onClick={() => state.setPage(Math.max(0, page - 1))}
                    >
                      ‹ {t.back}
                    </button>
                    <span aria-live="polite">
                      <span className="sr-only">{t.page} </span>
                      {page + 1} / {pages.length}
                    </span>
                    <button
                      type="button"
                      aria-disabled={page === pages.length - 1}
                      onClick={() => state.setPage(Math.min(pages.length - 1, page + 1))}
                    >
                      {t.next} ›
                    </button>
                  </div>
                )}
              </>
            ) : (
              <Pending locale={locale} request={request} />
            )}
          </div>
        </div>
        <div className="room-links">
          {state.embedded ? (
            <PillButton onClick={() => state.go("shop")}>{t.another}</PillButton>
          ) : <a href={state.shop}>{t.another}</a>}
          {invite && <ReadingInvite key={invite} locale={locale} href={invite} />}
        </div>
      </div>
      <div className="room-reviews">
        <h2 id="room-reviews" tabIndex={-1}>
          {t.readers}
        </h2>
        <PillButton onClick={state.clearBook}>{cafeCopy[locale].all}</PillButton>
        <ReviewAction locale={locale} entry={selected} write={write} reviewAccess={reviewAccess} disabled={disabled} />
      </div>
    </>
  );
}

export function ReadingDesk({ state, locale, posts, reviewsPending, scope = "feed", picker, write, reviewAccess, disabled }: DeskProps) {
  const t = shelf[locale];
  const { room, book, go } = state;
  useEffect(() => {
    if (room !== "cafe" || location.hash !== "#room-reviews") return;
    const heading = document.getElementById("room-reviews");
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: "start" });
  }, [room]);
  if (!room) return null;
  const reviews = scope === "hidden" ? [] : state.visible(posts).filter((note) => !note.moderated);
  const editions = new Map(reviews.map(({ entry }) => [edition(entry), entry]));
  const shopLabel = (
    <>
      <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 10 5 4h14l2 6M4 12v8h16v-8M9 20v-6h6v6M10 4l-1 6m5 -6 1 6" />
        <path d="M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0Z" />
      </svg>
      {t.bookshop}
    </>
  );
  return (
    <div className="reading-desk">
      <div className="room-masthead">
        <h1 id="village-room" tabIndex={-1} className="room-heading">
          {room === "square" ? (locale === "ko" ? "YES24" : "Apple Books") + " · " + t.charts : t.cafe}
        </h1>
        <div className="room-destinations">
          {!state.embedded && (
            <PillLink
              href={state.home}
              prefetch={false}
              className="room-home"
              onNavigate={(event) => {
                // A direct café visit can retain the initial room query on a same-path client navigation.
                event.preventDefault();
                window.location.assign(state.home);
              }}
            >
              <span aria-hidden="true">←</span> {t.square}
            </PillLink>
          )}
          {state.embedded ? (
            <PillButton className="room-shop" onClick={() => go("shop")}>{shopLabel}</PillButton>
          ) : (
            <PillLink className="room-shop" href={state.shop} prefetch={false}>{shopLabel}</PillLink>
          )}
        </div>
      </div>
      <div key={room} className="room-content">
        {room === "square" && (
          <>
            <BookWindow state={state} key={locale} locale={locale} />
            {!state.embedded && editions.size > 0 && (
              <section className="room-neighbors">
                <h2>{t.neighbors}</h2>
                {Array.from(editions.values())
                  .slice(0, 3)
                  .map((entry, i) => (
                    <button type="button" key={edition(entry)} onClick={() => go("cafe", entry)}>
                      <span aria-hidden="true">0{i + 1}</span>
                      <bdi>{entry.book.title}</bdi>
                      <small dir="auto">{entry.book.author}</small>
                      <span aria-hidden="true">→</span>
                    </button>
                  ))}
              </section>
            )}
          </>
        )}
        {room === "cafe" && (
          <>
            {book ? (
              <CafeBook
                key={edition(book)}
                entry={book}
                state={state}
                locale={locale}
                disabled={disabled}
                write={write}
                reviewAccess={reviewAccess}
              />
            ) : (
              <div className="room-reviews">
                <h2 id="room-reviews" tabIndex={-1}>
                  {t.nearby}
                </h2>
                {editions.size > 0 && (
                  <div className="room-filter">
                    <select
                      aria-label={t.filter}
                      value=""
                      onChange={(event) => {
                        const entry = editions.get(event.currentTarget.value);
                        if (entry) go("cafe", entry);
                      }}
                    >
                      <option value="">{t.all}</option>
                      {Array.from(editions, ([id, entry]) => (
                        <option key={id} value={id}>
                          {entry.book.title} · {entry.book.author}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <ReviewAction locale={locale} picker={picker} reviewAccess={reviewAccess} disabled={disabled} />
              </div>
            )}
            <CafeAudio
              locale={locale}
              reviews={reviews}
              onJoin={book ? undefined : (entry) => go("cafe", entry)}
            />
            {!reviewsPending && scope === "feed" && !reviews.length && (
              <p className="room-hint">{book ? t.empty : t.noReviews}</p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
