"use client";

import {
  createContext,
  useContext,
  memo,
  Suspense,
  use,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from "react";

import { preload } from "react-dom";
import reviewPaper from "@/assets/daylight/library-review-paper.webp";
import { createTranslator } from "@/i18n/create-translator";
import type { LibraryMessages } from "@/i18n/get-library-messages";
import { BookCoverImage } from "./book-cover";
import { useNearViewport } from "./use-near-viewport";
import { ChartSkeleton, ResultsSkeleton, RowSkeleton, ShelvesSkeleton, resultGrid } from "./library-skeleton";
import styles from "./library.module.css";
import { AppPromotion } from "@/components/app-promotion";
import type { Locale } from "@/i18n/config";
import { cn, monoContainer } from "@/lib/cn";
import { LibraryGuide } from "./library-guide";
import { sanitizeBookText } from "@/lib/library-book-text";
import {
  type LibraryProvider,
  type LibraryCategoryGroup,
  type LibraryTopic,
  type LibraryBook,
  type LibraryShelfSection,
} from "@/lib/library-shelves";

const MemoizedLibraryGuide = memo(LibraryGuide);

function yes24CategoryHref(id: string): string {
  return `https://www.yes24.com/Product/Category/Display/${id}`;
}

const LibraryContext = createContext<LibraryMessages | null>(null);

function useLibraryMessages() {
  const messages = useContext(LibraryContext);
  if (!messages) throw new Error("Missing library messages");
  return messages;
}

function formatPubDate(raw: string | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (digits.length >= 6) {
    return `${digits.slice(0, 4)}.${digits.slice(4, 6)}`;
  }
  return raw;
}

function LibraryShelfRow({
  section,
  moreLabel,
  prevLabel,
  nextLabel,
  onSelectBook,
  onSearchShelf,
  autoplayOffsetMs,
}: {
  section: LibraryShelfSection;
  moreLabel: string;
  prevLabel: string;
  nextLabel: string;
  onSelectBook: (book: LibraryBook) => void;
  onSearchShelf: (query: string) => void;
  autoplayOffsetMs: number;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const active =
    section.books.find((book) => book.itemId === activeId) ?? null;
  const showControls = section.books.length > 3;

  const updateControls = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    updateControls();
    el.addEventListener("scroll", updateControls, { passive: true });
    window.addEventListener("resize", updateControls);
    return () => {
      el.removeEventListener("scroll", updateControls);
      window.removeEventListener("resize", updateControls);
    };
  }, [section.books, updateControls]);

  const scrollByCard = useCallback((direction: "prev" | "next") => {
    const el = scrollRef.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>("[data-book-card]");
    const step = card ? card.offsetWidth + 12 : el.clientWidth / 3;
    el.scrollBy({
      left: direction === "next" ? step : -step,
      behavior: "smooth",
    });
  }, []);

  useEffect(() => {
    if (!showControls || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = scrollRef.current;
    if (!el) return;

    let inView = !("IntersectionObserver" in window);
    const visibility = inView ? null : new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
    });
    visibility?.observe(el);
    let paused = false;
    const pause = () => {
      paused = true;
    };
    const resume = () => {
      paused = false;
    };

    const advance = () => {
      if (paused || !inView || document.hidden) return;
      const track = scrollRef.current;
      if (!track) return;
      const atEnd =
        track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
      if (atEnd) {
        track.scrollTo({ left: 0, behavior: "smooth" });
        return;
      }
      const card = track.querySelector<HTMLElement>("[data-book-card]");
      const step = card ? card.offsetWidth + 12 : track.clientWidth / 3;
      track.scrollBy({ left: step, behavior: "smooth" });
    };

    el.addEventListener("mouseenter", pause);
    el.addEventListener("mouseleave", resume);
    el.addEventListener("focusin", pause);
    el.addEventListener("focusout", resume);

    let intervalId = 0;
    const startId = window.setTimeout(() => {
      advance();
      intervalId = window.setInterval(advance, 5000);
    }, autoplayOffsetMs);

    return () => {
      visibility?.disconnect();
      window.clearTimeout(startId);
      window.clearInterval(intervalId);
      el.removeEventListener("mouseenter", pause);
      el.removeEventListener("mouseleave", resume);
      el.removeEventListener("focusin", pause);
      el.removeEventListener("focusout", resume);
    };
  }, [showControls, section.books.length, autoplayOffsetMs]);

  if (section.books.length === 0) return null;

  return (
    <div
      id={`shelf-${section.id}`}
      className={cn(styles.shelf, styles.scrollTarget, "grid grid-cols-1 gap-2 nav:grid-cols-[minmax(12rem,0.65fr)_minmax(0,1.62fr)] nav:gap-8")}
    >
      <div className="flex min-h-0 flex-col gap-4">
        <div className={styles.shelfLabel}>
          <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
            <path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-6-2-10 1Zm0 0v14" />
          </svg>
          <div className="flex flex-wrap items-center gap-x-5">
            <h3>{section.name}</h3>
            <button
              type="button"
              onClick={() => onSearchShelf(section.query)}
              className={styles.link}
            >
              {moreLabel} →
            </button>
          </div>
          <p className={styles.shelfCaption}>
            {section.title}
          </p>
        </div>

        <div
          className="hidden min-h-[4rem] max-w-[21rem] nav:block"
          aria-live="polite"
        >
          {active ? (
            <>
              <p className="text-lg leading-snug">
                {active.title}
              </p>
              <p className="mt-1 text-muted">
                {[active.author, active.publisher].filter(Boolean).join(" · ")}
              </p>
              {active.description ? (
                <p className="mt-1.5 line-clamp-2 text-muted">
                  {active.description}
                </p>
              ) : null}
            </>
          ) : null}
        </div>
      </div>

      <div className="min-w-0 nav:col-start-2 nav:row-span-2 nav:row-start-1">
        <div
          ref={scrollRef}
          className="scrollbar-hide flex snap-x snap-mandatory gap-3 overflow-x-auto overflow-y-hidden scroll-smooth px-1 py-2"
          aria-label={section.name}
        >
          {section.books.map((book) => {
            const isActive = activeId === book.itemId;
            return (
              <button
                key={book.itemId}
                type="button"
                data-book-card
                onClick={() => onSelectBook(book)}
                onMouseEnter={() => setActiveId(book.itemId)}
                onMouseLeave={() => setActiveId(null)}
                onFocus={() => setActiveId(book.itemId)}
                onBlur={() => setActiveId(null)}
                aria-label={book.title}
                className={cn(
                  "flex w-[7.5rem] shrink-0 snap-start flex-col text-left sm:w-[9.25rem] nav:w-[9.75rem]",
                  activeId !== null && !isActive && "nav:opacity-65",
                )}
              >
                <span className={styles.coverSlot}>
                  <BookCoverImage size="shelf" src={book.coverUrl} alt={book.title} />
                </span>
                <span className={styles.bookTitle}>
                  {book.title}
                </span>
                <span className={styles.author}>
                  {book.author}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      {showControls && (
        <div className="flex items-center justify-end gap-2 nav:col-start-1 nav:row-start-2 nav:justify-start">
          <button
            type="button"
            className={styles.arrow}
            aria-label={prevLabel}
            disabled={!canPrev}
            onClick={() => scrollByCard("prev")}
          >
            ←
          </button>
          <button
            type="button"
            className={styles.arrow}
            aria-label={nextLabel}
            disabled={!canNext}
            onClick={() => scrollByCard("next")}
          >
            →
          </button>
        </div>
      )}
    </div>
  );
}

function BookPreviewModal({
  book: summary,
  locale,
  provider,
  picker,
  labels,
  onClose,
}: {
  book: LibraryBook;
  locale: Locale;
  provider: LibraryProvider;
  picker: boolean;
  labels: {
    close: string;
    detail: string;
    buy: string;
    attribution: string;
  };
  onClose: () => void;
}) {
  const t = createTranslator<LibraryMessages>(useLibraryMessages());
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const [book, setBook] = useState(summary);
  const [detailPending, setDetailPending] = useState(provider === "yes24" && !summary.description);
  const [section, setSection] = useState<"content" | "author" | null>(null);
  const [extra, setExtra] = useState<string | null>(null);
  useEffect(() => {
    if (provider !== "yes24") return;
    const controller = new AbortController();
    fetch(`/api/pokitstory-books?operation=detail&query=${summary.itemId}`, { signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        const detail = data?.items?.[0] as LibraryBook | undefined;
        if (detail?.itemId === summary.itemId && !controller.signal.aborted) {
          setBook({ ...summary, totalPages: detail.totalPages ?? summary.totalPages,
            description: sanitizeBookText(detail.description) || summary.description });
        }
      }).catch(() => {}).finally(() => {
        if (!controller.signal.aborted) setDetailPending(false);
      });
    return () => controller.abort();
  }, [provider, summary]);

  const noInfo = t("등록된 정보가 없습니다.");
  const infoError = t("정보를 불러오지 못했습니다.");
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
    panelRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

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
          {!picker && <AppPromotion locale={locale} placement="book" />}
          <div className={styles.description}>
            <div className={styles.noteHeader}>
              <span className={styles.marker}>{labels.detail}</span>
            </div>
            {detailPending ? (
              <div role="status" className={styles.ruled}>
                <span className="sr-only">{t("책을 불러오고 있어요…")}</span>
                <span aria-hidden="true" className={cn(styles.lines, styles.skeleton)} />
              </div>
            ) : <p className={styles.ruled}>{book.description || labels.attribution}</p>}
          </div>
          {provider === "yes24" && (
            <div className={styles.extra}>
              <div className="flex gap-3">
                {(["content", "author"] as const).map(key => (
                  <button key={key} type="button" aria-expanded={section === key}
                    className={cn(styles.strip, styles.mint)}
                    onClick={() => { setExtra(null); setSection(section === key ? null : key); }}>
                    {key === "content" ? t("목차") : t("저자 소개")}
                    <span aria-hidden="true">{section === key ? "−" : "+"}</span>
                  </button>
                ))}
              </div>
              {section && (
                <div aria-live="polite" className={styles.ruled}>
                  {extra ?? <><span className="sr-only">{t("책을 불러오고 있어요…")}</span><span aria-hidden="true" className={cn(styles.lines, styles.skeleton)} /></>}
                </div>
              )}
            </div>
          )}
          {book.description && <p className={styles.credit}>{labels.attribution}</p>}
        </div>

        <div className={styles.actions}>
          <button type="button" onClick={onClose} className={styles.strip}>
            {labels.close}
          </button>
          {picker ? (
            <button type="button" className={cn(styles.strip, styles.save)}
              onClick={() => window.ReactNativeWebView?.postMessage(JSON.stringify({
                type: "daylight.selectBook.v1", source: provider,
                book: { itemId: book.itemId, title: book.title, author: book.author,
                  coverUrl: book.coverUrl, link: book.link, totalPages: book.totalPages },
              }))}>
              <span className={styles.marker}>
                {t("이 책 선택")}
              </span>
            </button>
          ) : (
            <a href={book.link} target="_blank" rel="noreferrer" className={cn(styles.strip, styles.save)}>
              <span className={styles.marker}>{labels.buy} ↗</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

type LibraryActions = {
  locale: Locale;
  onSelect: (book: LibraryBook) => void;
  runSearch: (query: string, page?: number, genreId?: string) => void;
};

type LibraryStreams = {
  chart: Promise<LibraryBook[] | null>;
  shelves: Promise<LibraryShelfSection[]>;
  groups: Promise<LibraryCategoryGroup[]>;
};

const LibraryCharts = memo(function LibraryCharts({ locale, onSelect, category, chart }: {
  chart?: LibraryStreams["chart"];
  category?: { id: string; label: string };
  locale: Locale;
  onSelect: LibraryActions["onSelect"];
}) {
  const t = createTranslator<LibraryMessages>(useLibraryMessages());
  const initialChart = chart ? use(chart) : null;
  const labels: Record<string, string> = locale === "ko" ? {
    bestsellerRealtime: t("실시간 베스트셀러"),
    bestseller: t("종합 베스트셀러"),
    bestsellerDaily: t("일간 베스트셀러"),
    bestsellerMonthly: t("월간 베스트셀러"),
    bestsellerSteady: t("스테디셀러"),
    bestsellerDeal: t("특가 베스트셀러"),
    newproduct: t("신간"),
    newproductAttention: t("주목할 신간"),
  } : {
    ...(locale === "zh-TW" ? {} : { toppaidebooks: t("유료 도서 순위") }),
    topfreeebooks: t("무료 도서 순위"),
  };
  const categoryId = category?.id;
  const sectionRef = useRef<HTMLElement>(null);
  const nearViewport = useNearViewport(sectionRef, !category);
  const [chartDate, setChartDate] = useState("");
  const defaultFeed = category ? "newproductAttention" : Object.keys(labels)[0];
  const [feed, setFeed] = useState(defaultFeed);
  const [books, setBooks] = useState<(LibraryBook & { rank?: number })[] | null>(initialChart);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const chartMenu = useRef<HTMLDetailsElement>(null);
  const chartTrigger = useRef<HTMLElement>(null);
  useEffect(() => {
    if (category || locale !== "ko") return;
    function dismissMenu(event: PointerEvent) {
      const menu = chartMenu.current;
      if (menu?.open && event.target instanceof Node && !menu.contains(event.target)) {
        menu.open = false;
      }
    }
    document.addEventListener("pointerdown", dismissMenu);
    return () => document.removeEventListener("pointerdown", dismissMenu);
  }, [category, locale]);
  useEffect(() => {
    if (!nearViewport) return;
    if (initialChart && feed === defaultFeed) {
      setBooks(initialChart);
      setChartDate("");
      setFailed(false);
      return;
    }
    const controller = new AbortController();
    setBooks(null);
    setChartDate("");
    setFailed(false);
    const endpoint = locale === "ko" ? "/api/pokitstory-books" : "/api/library-books";
    fetch(`${endpoint}?operation=chart&locale=${locale}&query=${feed}${categoryId ? "&categoryId=" + categoryId : ""}`, { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error();
        const payload = await response.json();
        if (!Array.isArray(payload.items)) throw new Error();
        if (!controller.signal.aborted) {
          setBooks(payload.items);
          setChartDate(payload.chartDate ?? "");
        }
      }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [feed, attempt, locale, categoryId, defaultFeed, initialChart, nearViewport]);
  const heading = category ? t("{{label}} 주목할 신간", { label: category.label }) : t("YES24 국내도서 순위");
  return <section ref={sectionRef} id={category ? "category-new-books" : "library-charts"} className={cn(category ? "my-5" : styles.chartSheet, styles.scrollTarget)}>
    <div className={category ? undefined : styles.chartHeader}>
      <h2 className={category ? "text-lg" : styles.marker}>{heading}</h2>
      {!category && (locale === "ko" ? (
        <details
          ref={chartMenu}
          className="relative max-w-full"
          onKeyDown={event => {
            if (event.key !== "Escape" || !event.currentTarget.open) return;
            event.preventDefault();
            event.stopPropagation();
            event.currentTarget.open = false;
            chartTrigger.current?.focus();
          }}
        >
          <summary ref={chartTrigger} aria-label={`${heading}: ${labels[feed]}`} className={styles.sort}>
            {labels[feed]}
            <svg aria-hidden="true" width="14" height="9" viewBox="0 0 14 9" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <path d="M1 1q3 4 6 6l6-6" />
            </svg>
          </summary>
          <div className={cn(styles.menu, "library-scrollbar")}>
            {Object.entries(labels).map(([key, label]) => (
              <button key={key} type="button" aria-pressed={feed === key} className="min-h-11 px-3 text-left hover:bg-ink/5 aria-pressed:bg-[#a8c99d]/55" onClick={() => {
                setFeed(key);
                if (chartMenu.current) chartMenu.current.open = false;
                chartTrigger.current?.focus();
              }}>
                {label}
              </button>
            ))}
          </div>
        </details>
      ) : <select aria-label={heading} value={feed} onChange={e => setFeed(e.target.value)} className={styles.sort}>
        {Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>)}
    </div>
    {chartDate && <small>{feed === "bestsellerMonthly" ? chartDate.slice(0, 7) : chartDate}</small>}
    {failed ? <button onClick={() => setAttempt(n => n + 1)} className="py-2 text-sm underline">{t("책 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.")} ↻</button>
      : books === null ? (
        <div role="status">
          <span className="sr-only">{t("책을 불러오고 있어요…")}</span>
          {category ? <RowSkeleton /> : <ChartSkeleton />}
        </div>
      )
      : books.length === 0 ? <p>{t("집계된 도서가 없습니다.")}</p>
      : !category ? (
        <div className={styles.chart}>
          <button type="button" onClick={() => onSelect(books[0])} className={styles.lead}>
            <span className={styles.leadCover}>
              <strong className={styles.rank}>{books[0].rank || 1}</strong>
              <BookCoverImage key={books[0].coverUrl} size="lead" immediate src={books[0].coverUrl} alt={books[0].title} />
            </span>
            <span className={styles.bookTitle}>{sanitizeBookText(books[0].title)}</span>
            <span className={styles.author}>{books[0].author}</span>
          </button>
          <ol key={feed} start={2} className={cn(styles.ranking, "library-scrollbar")}>
            {books.slice(1).map((book, index) => (
              <li key={book.itemId}>
                <button type="button" onClick={() => onSelect(book)}>
                  <span className={styles.thumbnail}><BookCoverImage size="thumbnail" immediate={index < 3} src={book.coverUrl} alt="" /></span>
                  <span className="min-w-0">
                    <strong className={styles.rank}>{book.rank || index + 2}</strong>
                    <span className={styles.bookTitle}>{sanitizeBookText(book.title)}</span>
                    <span className={styles.author}>{book.author}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <ol className="library-scrollbar mt-2 flex snap-x gap-3 overflow-x-auto py-2">
          {books.map((book, index) => (
            <li key={book.itemId} className="w-28 shrink-0 snap-start">
              <button type="button" onClick={() => onSelect(book)} className="relative w-full text-left">
                <span className={styles.coverSlot}>
                  <BookCoverImage size="shelf" src={book.coverUrl} alt={book.title} />
                  <strong className={styles.rank}>{book.rank || index + 1}</strong>
                </span>
                <span className={styles.bookTitle}>{sanitizeBookText(book.title)}</span>
                <span className={styles.author}>{book.author}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
  </section>;
});

const CuratedShelves = memo(function CuratedShelves({ locale, data, onSelect, runSearch }: LibraryActions & {
  data: LibraryStreams["shelves"];
}) {
  const t = createTranslator<LibraryMessages>(useLibraryMessages());
  const shelves = use(data);
  if (!shelves.some(shelf => shelf.books.length)) return null;
  return (
    <section
      className="mt-3"
      aria-labelledby="library-shelves-heading"
    >
      <div className={monoContainer}>
        <h2 id="library-shelves-heading" className={styles.shelvesHeading}>
          {locale === "ko" ? "주제별 책장" : <>{t("하루의 결에 맞는")} {t("책장을")} {t("열어 봅니다.")}</>}
        </h2>

        <div>
          {shelves.map((shelf, index) => (
            <LibraryShelfRow
              key={shelf.id}
              section={shelf}
              moreLabel={t("20권 더 보기")}
              prevLabel={`${shelf.name} ${t("이전")}`}
              nextLabel={`${shelf.name} ${t("다음")}`}
              onSelectBook={onSelect}
              onSearchShelf={runSearch}
              autoplayOffsetMs={(index + 1) * 1000}
            />
          ))}
        </div>
      </div>
    </section>
  );
});

const Categories = memo(function Categories({ locale, data, onSelect, runSearch }: LibraryActions & {
  data: LibraryStreams["groups"];
}) {
  const t = createTranslator<LibraryMessages>(useLibraryMessages());
  const isAppleBooks = locale !== "ko";
  const categoryGroups = use(data);
  const [showAllGroups, setShowAllGroups] = useState(false);
  const [subCategory, setSubCategory] = useState<{ id: string; label: string } | null>(null);
  const [selectedGroupId, setSelectedGroupId] = useState<string>(
    () => categoryGroups[0]?.id ?? "001001047",
  );

  const activeGroup =
    categoryGroups.find((g) => g.id === selectedGroupId) ??
    categoryGroups[0] ??
    null;

  const visibleGroups = showAllGroups
    ? categoryGroups
    : categoryGroups.slice(0, 12);

  if (!categoryGroups.length) return null;
  return (
    <div className={monoContainer}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="library-categories-heading" className={styles.heading}>
            {t("YES24 국내도서")} {t("분야별로")} {t("둘러보기.")}
          </h2>
          <p className="mt-2 text-muted">
            {t("분야를 선택하면 그 분야의 주목할 신간을 볼 수 있어요.")}
          </p>
        </div>
        <a
          href={
            isAppleBooks
              ? locale === "ja"
                ? "https://books.apple.com/jp/genre/books/id38"
                : "https://books.apple.com/us/genre/books/id38"
              : yes24CategoryHref("001")
          }
          target="_blank"
          rel="noreferrer"
          className={cn(styles.strip, styles.mint)}
        >
          {t("국내도서 전체 ↗")}
        </a>
      </div>

      <div className={styles.directory}>
        <div className="flex flex-wrap items-center gap-1.5">
          {visibleGroups.map((group) => {
            const isSelected = activeGroup?.id === group.id;
            return (
              <button
                key={group.id}
                type="button"
                onClick={() => { setSubCategory(null); setSelectedGroupId(group.id); }}
                aria-pressed={isSelected}
                className={styles.tab}
              >
                {group.label}
              </button>
            );
          })}

          {categoryGroups.length > 12 ? (
            <button
              type="button"
              onClick={() => setShowAllGroups((prev) => !prev)}
              className={styles.link}
            >
              {showAllGroups
                ? t("주요 분야만 보기")
                : `${t("전체 분야 보기")} (${categoryGroups.length})`}
            </button>
          ) : null}
        </div>

        {activeGroup ? (
          <div className={styles.categoryPage}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg">
                {activeGroup.label}
              </h3>
              {isAppleBooks && activeGroup.query ? (
                <button
                  type="button"
                  onClick={() => runSearch(activeGroup.query!, 1, activeGroup.genreId)}
                  className={styles.link}
                >
                  {t("{{label}} 전체 보기", { label: activeGroup.label })} →
                </button>
              ) : (
                <a
                  href={yes24CategoryHref(activeGroup.id)}
                  target="_blank"
                  rel="noreferrer"
                  className={styles.link}
                >
                  {t("{{label}} 전체 보기", { label: activeGroup.label })} ↗
                </a>
              )}
            </div>

            {!isAppleBooks && <LibraryCharts locale={locale} key={subCategory?.id ?? activeGroup.id} category={subCategory ?? activeGroup} onSelect={onSelect} />}
            {activeGroup.children.length > 0 ? (
              <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
                {activeGroup.children.map((sub) => (
                  <li key={sub.id}>
                    {isAppleBooks && sub.query ? (
                      <button
                        type="button"
                        onClick={() => runSearch(sub.query!, 1, sub.genreId)}
                        className={styles.subject}
                      >
                        <span>{sub.label}</span>
                        <span
                          aria-hidden="true"
                          className="text-[0.68rem] text-muted"
                        >
                          →
                        </span>
                      </button>
                    ) : (
                      <button type="button" onClick={() => { setSubCategory(sub); requestAnimationFrame(() => document.getElementById("category-new-books")?.scrollIntoView({ block: "start" })); }} aria-pressed={subCategory?.id === sub.id}
                        className={styles.subject}>{sub.label}</button>
                    )}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
});

function WhenCategoriesExist({ data, children }: { data: LibraryStreams["groups"]; children: React.ReactNode }) {
  return use(data).length ? children : null;
}

type LibraryProps = LibraryStreams & { hero: React.ReactNode; locale: Locale; topics: LibraryTopic[] };

export function LibraryExperience({ messages, ...props }: LibraryProps & { messages: LibraryMessages }) {
  // The first promotion and chart share this CSS background. Discover it before layout.
  preload(reviewPaper.src, { as: "image", fetchPriority: "high" });
  return (
    <LibraryContext.Provider value={messages}>
      <LibraryContent {...props} />
    </LibraryContext.Provider>
  );
}

function LibraryContent({
  locale, topics, chart, shelves, groups, hero,
}: LibraryProps) {
  const t = createTranslator<LibraryMessages>(useLibraryMessages());
  const [picker, setPicker] = useState(false);
  useEffect(() => {
    setPicker(new URLSearchParams(window.location.search).get("picker") === "1" && !!window.ReactNativeWebView?.postMessage);
  }, []);
  const searchSectionRef = useRef<HTMLElement>(null);
  const categoriesSectionRef = useRef<HTMLElement>(null);

  const [selected, setSelected] = useState<LibraryBook | null>(null);
  const [books, setBooks] = useState<LibraryBook[]>([]);
  const [query, setQuery] = useState("");
  const [listing, setListing] = useState<{
    query: string;
    page: number;
    genreId?: string;
  }>({ query: "", page: 1 });
  const resultsRef = useRef<HTMLDivElement>(null);
  const [pendingHeight, setPendingHeight] = useState<number>();
  const [shownPage, setShownPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const firstPage = 1 + Math.floor((shownPage - 1) / 5) * 5;
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const provider = locale === "ko" ? "yes24" : "apple-books";
  const isAppleBooks = provider === "apple-books";

  useEffect(() => {
    if (!listing.query) return;
    const controller = new AbortController();
    async function loadBooks() {
      const endpoint = isAppleBooks
        ? `/api/library-books?${new URLSearchParams({
            locale,
            query: listing.query,
            page: String(listing.page),
            ...(listing.genreId ? { genre: listing.genreId } : {}),
          })}`
        : `/api/pokitstory-books?${new URLSearchParams({
            operation: "search",
            query: listing.query,
            page: String(listing.page),
          })}`;

      try {
        const response = await fetch(endpoint, {
          signal: controller.signal,
        });
        const payload = await response.json();
        if (!response.ok || !Array.isArray(payload.items)) {
          throw new Error("books_unavailable");
        }
        if (controller.signal.aborted) return;
        setBooks(
          (payload.items as LibraryBook[]).map((item) => ({
            ...item,
            title: sanitizeBookText(item.title),
            description: sanitizeBookText(item.description),
          })),
        );
        setShownPage(listing.page);
        setTotalPages(payload.totalPages ?? (listing.page + Number(payload.hasMore === true)));
        setHasMore(payload.hasMore === true);
      } catch {
        if (!controller.signal.aborted) {
          setFailed(true);

        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void loadBooks();
    return () => controller.abort();
  }, [isAppleBooks, listing, locale]);

  const runSearch = useCallback(
    (nextQuery: string, page = 1, genreId?: string) => {
    const normalized = nextQuery.trim();
    if (!normalized) return;
    if (normalized !== listing.query || genreId !== listing.genreId) {
      setBooks([]); setShownPage(1); setTotalPages(1); setHasMore(false);
    }
    setPendingHeight(normalized === listing.query && genreId === listing.genreId ? resultsRef.current?.getBoundingClientRect().height : undefined);
    setQuery(normalized);
    setSelected(null);
    setFailed(false);
    setLoading(true);
    setListing({ query: normalized, page, genreId });
    if (normalized !== listing.query || page === 1 && listing.page === 1) searchSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
    },
    [listing],
  );

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    runSearch(query, 1);
  }

  function clearSearch() {
    setLoading(false);
    setQuery("");
    setListing({ query: "", page: 1 });
    setBooks([]);
    setFailed(false);
    setHasMore(false);
  }

  return (
    <main className={styles.main}>
      {hero}

      <div className={monoContainer} data-hide-in-pokit-app>
        <AppPromotion locale={locale} placement="library-top" />
      </div>

      {/* Search */}
      <section
        ref={searchSectionRef}
        className={styles.scrollTarget}
        aria-label={t("제목·저자 검색")}
      >
        <div className={monoContainer}>
          <div className={styles.searchSlip}>
            <form onSubmit={submitSearch} className={styles.search}>
              <label className="sr-only" htmlFor="library-search">
                {t("제목·저자 검색")}
              </label>
              <svg aria-hidden="true" width="25" height="25" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round">
                <path d="M14 3C3-1-2 15 8 18C20 21 22 4 11 3M16 16l6 7q2 1 2-1l-7-6"/>
                <path d="M6 10q.6-3 3-3.6" strokeWidth="1.1"/>
              </svg>
              <input
                id="library-search"
                type="search"
                maxLength={100}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("제목 또는 저자 입력")}
                enterKeyHint="search"
              />
              {listing.query ? (
                <button
                  type="button"
                  onClick={clearSearch}
                  className={styles.clear}
                  aria-label={t("책장으로")}
                >
                  ×
                </button>
              ) : null}
              <button
                type="submit"
                disabled={!query.trim() || loading}
                className={styles.searchSubmit}
              >
                <span className={styles.marker}>{t("검색")}</span>
              </button>
            </form>

            <div className={styles.topics}>
              <div className={cn(styles.tabs, "scrollbar-hide")} role="group" aria-label={t("주제")}>
                {topics.map((shelf) => {
                  const active = listing.query === shelf.query;
                  return (
                    <button
                      key={shelf.id}
                      type="button"
                      onClick={() => runSearch(shelf.query, 1)}
                      aria-pressed={active}
                      className={styles.topic}
                    >
                      {shelf.name}
                    </button>
                  );
                })}
              </div>

              <Suspense fallback={<span className="w-20" />}>
                <WhenCategoriesExist data={groups}>
                  <button
                    type="button"
                    onClick={() =>
                      categoriesSectionRef.current?.scrollIntoView({
                        behavior: "smooth",
                        block: "start",
                      })
                    }
                    className={styles.link}
                  >
                    {t("분야별 탐색")} ↓
                  </button>
                </WhenCategoriesExist>
              </Suspense>
            </div>
          </div>

          {/* ── Active Search Results (20 books / page) ── */}
          {listing.query ? (
            <div ref={resultsRef} style={loading && pendingHeight ? { height: pendingHeight, overflow: "clip" } : undefined} className="mt-8">
              <div className={styles.resultsHeader}>
                <div>
                  <p className="m-0 text-green">
                    {t("국내도서 검색 결과")}
                    {books.length > 0
                      ? ` · ${t("{{page}}페이지 · {{count}}권", { page: shownPage, count: books.length })}`
                      : null}
                  </p>
                  <h2 className={styles.heading}>
                    {listing.query}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={clearSearch}
                  className={styles.link}
                >
                  ← {t("책장으로")}
                </button>
              </div>

              {loading && !books.length ? (
                <div role="status">
                  <span className="sr-only">{t("책을 불러오고 있어요…")}</span>
                  <ResultsSkeleton />
                </div>
              ) : failed && !books.length ? (
                <p
                  role="alert"
                  className={styles.notice}
                >
                  {t("책 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.")}
                </p>
              ) : books.length === 0 ? (
                <p className={styles.notice}>
                  {t("검색 결과가 없어요. 다른 제목이나 저자로 찾아보세요.")}
                </p>
              ) : (
                <ul className={resultGrid} aria-busy={loading}>
                  {books.map((book) => (
                    <li key={book.itemId}>
                      <button
                        type="button"
                        onClick={() => setSelected(book)}
                        className="flex w-full flex-col text-left"
                      >
                        <span className={styles.coverSlot}>
                          <BookCoverImage size="result" src={book.coverUrl} alt={book.title} />
                        </span>
                        <span className={cn(styles.bookTitle, styles.resultTitle)}>
                          {book.title}
                        </span>
                        <span className={styles.author}>
                          {[book.author, book.publisher]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {failed && books.length > 0 && <p role="alert">{t("책 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.")}</p>}
              {(shownPage > 1 || hasMore) ? (
                <div aria-busy={loading} className="relative mt-7 flex items-center justify-center gap-1 font-sans text-sm text-ink">
                  <button
                    type="button"
                    className={styles.arrow}
                    aria-label={t("이전")}
                    disabled={loading || shownPage === 1}
                    onClick={() => runSearch(listing.query, shownPage - 1, listing.genreId)}
                  >
                    ←
                  </button>
                  {loading && <span role="status" className="absolute bottom-full mb-1 bg-paper px-2 text-sm">{t("책을 불러오고 있어요…")}</span>}
                  {Array.from({ length: Math.min(5, totalPages - firstPage + 1) }, (_, i) => firstPage + i).map(n => (
                    <button key={n} type="button" disabled={loading || n === shownPage} aria-current={n === shownPage ? "page" : undefined}
                      className={styles.pageNumber}
                      onClick={() => runSearch(listing.query, n, listing.genreId)}>{n}</button>
                  ))}
                  <button
                    type="button"
                    className={styles.arrow}
                    aria-label={t("다음")}
                    disabled={loading || !hasMore}
                    onClick={() => runSearch(listing.query, shownPage + 1, listing.genreId)}
                  >
                    →
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </section>

      <Suspense fallback={<ChartSkeleton sheet />}>
        <LibraryCharts chart={chart} key={locale} locale={locale} onSelect={setSelected} />
      </Suspense>
      <Suspense fallback={<ShelvesSkeleton count={topics.length} />}>
        <CuratedShelves data={shelves} locale={locale} onSelect={setSelected} runSearch={runSearch} />
      </Suspense>
      <section ref={categoriesSectionRef} id="library-categories"
        className={cn(styles.scrollTarget, "mt-16 max-nav:mt-12")} aria-labelledby="library-categories-heading">
        <Suspense fallback={<RowSkeleton />}>
          <Categories data={groups} locale={locale} onSelect={setSelected} runSearch={runSearch} />
        </Suspense>
      </section>

      <div className={cn(monoContainer, "mt-10")}>
        <p className="m-0 leading-relaxed text-muted">
          {t("도서 정보와 표지는 YES24에서 제공하며, 상품 페이지에서 최신 정보를 확인할 수 있어요.")}
        </p>
      </div>

      <MemoizedLibraryGuide locale={locale} previewOpen={!!selected} />

      {selected ? (
        <BookPreviewModal
          key={provider + selected.itemId}
          provider={provider}
          locale={locale}
          picker={picker}
          book={selected}
          labels={{
            close: t("닫기"),
            detail: t("책 소개"),
            buy: t("YES24에서 책 보기"),
            attribution: t("도서 정보와 표지는 YES24에서 제공하며, 상품 페이지에서 최신 정보를 확인할 수 있어요."),
          }}
          onClose={() => setSelected(null)}
        />
      ) : null}
    </main>
  );
}
