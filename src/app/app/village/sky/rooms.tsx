"use client";

import { isCuratedBook } from "@/lib/library-curation";
import { useEffect, useState } from "react";
import { PillButton } from "@/components/pill-button";
import { BookCoverImage } from "@/app/[locale]/(site)/(pages)/app/library/book-cover";
import { useBookRail } from "@/app/[locale]/(site)/(pages)/app/library/use-book-rail";
import type { Locale } from "@/i18n/config";
import { sanitizeBookText } from "@/lib/library-book-text";
import type { LibraryBook } from "@/lib/library-shelves";
import { appleCountry, artwork } from "../book-store";
import type { Entry, Note } from "../types";
import { type CafeStart, cafeUrl, shelf, shopUrl } from "./shelf";
import { CafeAudio } from "./cafe-audio";
import { cafeCopy } from "./cafe-copy";
import "./rooms.css";
import "./rooms-web.css";
import "./cafe.css";

const edition = (entry: Entry) => entry.source + ":" + entry.book.itemId;
type Place = "square" | "cafe" | "shop";
type Options = {
  available: boolean;
  embedded?: boolean;
  wide: boolean;
  locale: Locale;
  monitor: boolean;
  cafe?: CafeStart;
  onBrowse?: () => void;
};

export function useRooms({
  available,
  wide,
  locale,
  monitor,
  cafe,
  onBrowse,
  embedded = false,
}: Options) {
  const shop = shopUrl(locale, monitor);
  const [place, setPlace] = useState<Place | undefined>(
    cafe ? "cafe" : undefined,
  );
  const [book, setBook] = useState(cafe?.book);
  const [page, setPage] = useState(cafe?.page ?? 0);
  const [until, setUntil] = useState(cafe?.until);
  const room = available
    ? (place ?? (wide || embedded ? "square" : "cafe"))
    : undefined;

  function go(next: Place, selection?: Entry) {
    // A full navigation applies the destination’s document policy.
    if (!embedded && next === "shop") return window.location.assign(shop);
    if (next === "square") onBrowse?.();
    if (next === "cafe" && selection) {
      if (!book || edition(selection) !== edition(book)) {
        setPage(0);
        setUntil(undefined);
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
      else if (top < 40 || top > innerHeight * 0.48)
        heading.scrollIntoView({ block: "start" });
    });
  }
  function visible(posts: Note[], includeModerated = false) {
    if (room === "cafe")
      return posts.filter(
        (note) =>
          (includeModerated || !note.moderated) &&
          (!book || edition(book) === edition(note.entry)),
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
    until,
    setUntil,
    go,
    visible,
    shop,
    clearBook: () => setBook(undefined),
  };
}
export type Rooms = ReturnType<typeof useRooms>;

function useCatalogue(url: string, itemId?: number, allowEmpty = false) {
  const [data, setData] = useState<LibraryBook[]>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      if (!url) throw Error();
      const response = await fetch(url, {
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(12000),
        ]),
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
      if (!allowEmpty && !books.length) throw Error();
      if (!controller.signal.aborted) setData(books);
    }
    void load().catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [url, itemId, attempt, allowEmpty]);
  return {
    data,
    failed,
    retry() {
      setFailed(false);
      setAttempt(attempt + 1);
    },
  };
}

export function Pending({
  locale,
  request,
}: {
  locale: Locale;
  request: ReturnType<typeof useCatalogue>;
}) {
  const t = shelf[locale];
  return (
    <div className="room-pending" role="status">
      {request.failed ? (
        <>
          {t.error}{" "}
          <button type="button" onClick={request.retry}>
            {t.retry}
          </button>
        </>
      ) : (
        t.loading
      )}
    </div>
  );
}

export function Cover({ entry }: { entry: Entry }) {
  const url = artwork(entry);
  return (
    <span className="room-artwork" aria-hidden="true">
      {url ? (
        <BookCoverImage
          size="shelf"
          key={url}
          immediate
          src={url}
          alt={entry.book.title}
        />
      ) : (
        <span className="library-missing-cover">{entry.book.title}</span>
      )}
    </span>
  );
}

export function useWindowBooks(locale: Locale) {
  const korean = locale === "ko";
  const query = korean
    ? "bestsellerRealtime"
    : locale === "zh-TW"
      ? "topfreeebooks"
      : "toppaidebooks";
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
  const { scrollRef, canPrev, canNext, scrollByCard } =
    useBookRail<HTMLDivElement>(state.wide ? (request.data ?? null) : null);
  const browse = state.embedded ? null : (
    <a className="room-find" href={state.shop}>
      {t.find} →
    </a>
  );
  return (
    <>
      {state.wide && (
        <div className="room-rail-header">
          {state.room === "cafe" && <h2>{t.together}</h2>}
          {browse}
          {(canPrev || canNext) && (
            <div className="room-rail-controls">
              <PillButton
                aria-label={t.prevBooks}
                disabled={!canPrev}
                onClick={() => scrollByCard("prev")}
              >
                ←
              </PillButton>
              <PillButton
                aria-label={t.nextBooks}
                disabled={!canNext}
                onClick={() => scrollByCard("next")}
              >
                →
              </PillButton>
            </div>
          )}
        </div>
      )}
      <div ref={scrollRef} className="book-rail scrollbar-hide">
        {picks ? (
          picks.slice(0, state.wide || state.embedded ? 30 : 3).map((book) => {
            const entry: Entry = {
              source: korean ? "yes24" : "apple-books",
              book,
            };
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

// The app keeps the bridge on a single URL. A book choice opens the café in place.
const findCopy = {
  ko: ["제목·저자 검색", "검색", "검색 결과가 없어요."],
  en: ["Title or author", "Search", "No books found."],
  ja: ["書名・著者で検索", "検索", "本が見つかりませんでした。"],
  "zh-TW": ["搜尋書名或作者", "搜尋", "找不到書籍。"],
};

type ShopProps = { state: Rooms; locale: Locale };

function ShopResults({ state, locale, query }: ShopProps & { query: string }) {
  const korean = locale === "ko";
  const endpoint = korean ? "/api/pokitstory-books" : "/api/library-books";
  const params = new URLSearchParams({
    operation: "search",
    locale,
    query,
    page: "1",
  });
  const request = useCatalogue(endpoint + "?" + params, undefined, true);
  if (!request.data) return <Pending locale={locale} request={request} />;
  if (!request.data.length) return <p role="status">{findCopy[locale][2]}</p>;
  return (
    <div className="webview-results">
      {request.data.map((book) => {
        const entry: Entry = { source: korean ? "yes24" : "apple-books", book };
        return (
          <PillButton
            key={book.itemId}
            className="room-cover"
            onClick={() => state.go("cafe", entry)}
          >
            <Cover entry={entry} />
            <strong dir="auto">{sanitizeBookText(book.title)}</strong>
            <small dir="auto">{book.author}</small>
          </PillButton>
        );
      })}
    </div>
  );
}

function AppBookshop({ state, locale }: ShopProps) {
  const [query, setQuery] = useState("");
  const [placeholder, search] = findCopy[locale];
  return (
    <>
      <form
        className="webview-search"
        onSubmit={(event) => {
          event.preventDefault();
          setQuery(
            String(new FormData(event.currentTarget).get("query") || "").trim(),
          );
        }}
      >
        <input
          type="search"
          name="query"
          placeholder={placeholder}
          aria-label={placeholder}
          maxLength={100}
          onChange={(event) => {
            if (!event.target.value) setQuery("");
          }}
        />
        <PillButton type="submit">{search}</PillButton>
      </form>
      <p className="mb-4 text-balance text-sm">{shelf[locale].guide}</p>
      {query ? (
        <ShopResults key={query} query={query} state={state} locale={locale} />
      ) : (
        <BookWindow state={state} locale={locale} />
      )}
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
  scope?: "feed" | "mine" | "bookmarks" | "hidden";
  recommend?: { label: string; expanded: boolean; toggle: () => void };
  write?: (entry: Entry) => void;
  disabled?: boolean;
};

const readingDuration = 15 * 60;

function remaining(until?: number) {
  if (!until) return 0;
  const seconds = Math.ceil((until - Date.now()) / 1000);
  return seconds > 0 && seconds <= readingDuration ? seconds : 0;
}

function ReadingSession({
  state,
  href,
  locale,
}: {
  state: Rooms;
  href: string;
  locale: Locale;
}) {
  const t = cafeCopy[locale];
  const { until, setUntil } = state;
  // A shared deadline keeps late arrivals and background tabs on the same clock.
  const [seconds, setSeconds] = useState(() => remaining(until));
  const active = seconds > 0;
  useEffect(() => {
    if (!active) return;
    const tick = () => setSeconds(remaining(until));
    const timer = window.setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [active, until]);

  const link = active ? href + "&until=" + until : href;
  return (
    <>
      {active && (
        <span role="timer" className="font-sans tabular-nums">
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
        </span>
      )}
      <PillButton
        onClick={() => {
          setSeconds(active ? 0 : readingDuration);
          setUntil(active ? undefined : Date.now() + readingDuration * 1000);
        }}
      >
        {active ? t.leave : t.start}
      </PillButton>
      {!state.embedded && (
        <ReadingInvite key={link} href={link} locale={locale} />
      )}
      {until && !active && (
        <span role="status" className="w-full text-sm">
          {t.finished}
        </span>
      )}
    </>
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
  disabled,
}: Pick<DeskProps, "locale" | "state" | "write" | "disabled"> & {
  entry: Entry;
}) {
  const t = shelf[locale];
  const country = appleCountry(entry);
  const endpoint =
    entry.source === "yes24"
      ? "/api/pokitstory-books?operation=detail"
      : country
        ? "/api/library-books?operation=detail&country=" + country
        : "";
  const request = useCatalogue(
    endpoint && endpoint + "&query=" + entry.book.itemId,
    entry.book.itemId,
  );
  const detail = request.data?.[0];
  const selected = detail ? { source: entry.source, book: detail } : entry;
  // Keep the page breaks and storefront identical for readers with different UI languages.
  const bookLocale = editionLocale(entry);
  const pages = paragraphs(
    sanitizeBookText(detail?.description ?? "") || t.missing,
    bookLocale ?? locale,
  );
  const page = Math.min(state.page, pages.length - 1);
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
              {entry.source === "yes24" ? "YES24" : "Apple Books"} ·{" "}
              {t.description}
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
                      onClick={() =>
                        state.setPage(Math.min(pages.length - 1, page + 1))
                      }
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
            <PillButton onClick={() => state.go("shop")}>
              {t.another}
            </PillButton>
          ) : (
            <a href={state.shop}>{t.another}</a>
          )}
          {detail && bookLocale && (
            <ReadingSession
              state={state}
              locale={locale}
              href={cafeUrl(bookLocale, false, entry.book.itemId, page)}
            />
          )}
        </div>
      </div>
      <div className="room-reviews">
        <h2 id="room-reviews" tabIndex={-1}>
          {t.readers}
        </h2>
        <PillButton onClick={state.clearBook}>
          {cafeCopy[locale].all}
        </PillButton>
        {write && selected.book.title && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => write(selected)}
          >
            {t.review} ↗
          </button>
        )}
      </div>
    </>
  );
}

export function ReadingDesk({
  state,
  locale,
  posts,
  scope = "feed",
  recommend,
  write,
  disabled,
}: DeskProps) {
  const t = shelf[locale];
  const { room, book, go } = state;
  useEffect(() => {
    if (room !== "cafe" || location.hash !== "#room-reviews") return;
    const heading = document.getElementById("room-reviews");
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: "start" });
  }, [room]);
  if (!room) return null;
  const reviews =
    scope === "hidden"
      ? []
      : state.visible(posts).filter((note) => !note.moderated);
  const editions = new Map(reviews.map(({ entry }) => [edition(entry), entry]));
  return (
    <div className="reading-desk">
      <nav aria-label={t.aisle}>
        <button
          type="button"
          aria-current={room === "square" ? "page" : undefined}
          onClick={() => go("square")}
        >
          {t.square}
        </button>
        {state.embedded ? (
          <PillButton
            aria-current={room === "shop" ? "page" : undefined}
            onClick={() => go("shop")}
          >
            {t.bookshop}
          </PillButton>
        ) : (
          <a href={state.shop}>{t.bookshop}</a>
        )}
        <button
          type="button"
          aria-current={room === "cafe" ? "page" : undefined}
          onClick={() => go("cafe")}
        >
          {t.cafe}
        </button>
      </nav>
      <div key={room} className="room-content">
        <h1 id="village-room" tabIndex={-1} className="room-heading">
          {room === "shop"
            ? t.bookshop
            : room === "square"
              ? (locale === "ko" ? "YES24" : "Apple Books") + " · " + t.charts
              : t.cafe}
        </h1>
        {room === "shop" && (
          <AppBookshop key={locale} locale={locale} state={state} />
        )}
        {room === "square" && (
          <>
            <BookWindow state={state} key={locale} locale={locale} />
            {!state.embedded && editions.size > 0 && (
              <section className="room-neighbors">
                <h2>{t.neighbors}</h2>
                {Array.from(editions.values())
                  .slice(0, 3)
                  .map((entry, i) => (
                    <button
                      type="button"
                      key={edition(entry)}
                      onClick={() => go("cafe", entry)}
                    >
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
            {!book && (
              <div className="room-welcome mb-4 text-balance text-[15px]">
                {cafeCopy[locale].welcome}
              </div>
            )}
            <CafeAudio
              locale={locale}
              reviews={reviews}
              onJoin={book ? undefined : (entry) => go("cafe", entry)}
            />
            {book ? (
              <CafeBook
                key={edition(book)}
                entry={book}
                state={state}
                locale={locale}
                disabled={disabled}
                write={write}
              />
            ) : (
              <>
                {!reviews.length && scope === "feed" && (
                  <BookWindow state={state} key={locale} locale={locale} />
                )}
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
                  {recommend && (
                    <PillButton
                      disabled={disabled}
                      aria-expanded={recommend.expanded}
                      onClick={recommend.toggle}
                    >
                      {recommend.label}
                    </PillButton>
                  )}
                  {!state.embedded &&
                    (reviews.length > 0 || scope !== "feed") && (
                      <a href={state.shop} className="room-find">
                        {t.find} →
                      </a>
                    )}
                </div>
              </>
            )}
            {scope === "feed" && !reviews.length && (
              <p className="room-hint">{book ? t.empty : t.noReviews}</p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
