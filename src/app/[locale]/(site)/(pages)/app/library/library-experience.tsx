"use client";

import Image from "next/image";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from "react";

import styles from "./library.module.css";
import { AppPromotion } from "@/components/app-promotion";
import type { Locale } from "@/i18n/config";
import { cn, monoContainer } from "@/lib/cn";
import { LibraryGuide } from "./library-guide";
import {
  sanitizeBookText,
  type InitialLibraryData,
  type LibraryBook,
  type LibraryShelfSection,
} from "@/lib/library-shelves";

function yes24CategoryHref(id: string): string {
  return `https://www.yes24.com/Product/Category/Display/${id}`;
}

const copy = {
  ko: {
    introduction: "산문·소설부터 산책·휴식·계절을 주제로 한 책까지, 지금 읽고 싶은 책을 찾아보세요. YES24 도서 정보로 제목과 저자를 검색하고, 주제별 책장에서 다음 한 권을 고를 수 있어요.",
    heroLine1: "오늘의 문장을",
    heroAccent: "서재에",
    heroRest: "남겨 봅니다.",
    shelvesLine1: "하루의 결에 맞는",
    shelvesAccent: "책장을",
    shelvesRest: "열어 봅니다.",
    shelvesCta: "분야별 탐색",
    topicsLabel: "주제",
    rowMore: "20권 더 보기",
    categoriesLine1: "YES24 국내도서",
    categoriesAccent: "분야별로",
    categoriesRest: "둘러보기.",
    categoriesCta: "국내도서 전체 ↗",
    categoriesHint: "분야를 선택하면 그 분야의 주목할 신간을 볼 수 있어요.",
    openParentCategory: (label: string) => `${label} 전체 보기`,
    showAllCategories: "전체 분야 보기",
    showFewerCategories: "주요 분야만 보기",
    previous: "이전",
    next: "다음",
    search: "제목·저자 검색",
    submit: "검색",
    loading: "책을 불러오고 있어요…",
    empty: "검색 결과가 없어요. 다른 제목이나 저자로 찾아보세요.",
    error: "책 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
    detail: "책 소개",
    buy: "YES24에서 책 보기",
    close: "닫기",
    attribution:
      "도서 정보와 표지는 YES24에서 제공하며, 상품 페이지에서 최신 정보를 확인할 수 있어요.",
    backToShelves: "책장으로",
    result: "국내도서 검색 결과",
    pageLabel: (page: number, count: number) => `${page}페이지 · ${count}권`,
  },
  en: {
    introduction: "Browse Apple Books titles by theme, from essays and fiction to walks, rest, and seasonal reading. Search by title or author, or start with a shelf that fits what you feel like reading.",
    heroLine1: "A quiet shelf",
    heroAccent: "for",
    heroRest: "your day.",
    shelvesLine1: "Books arranged",
    shelvesAccent: "by",
    shelvesRest: "daily rhythm.",
    shelvesCta: "Browse topics",
    topicsLabel: "Topics",
    rowMore: "See 20 results",
    categoriesLine1: "Explore Apple Books",
    categoriesAccent: "by",
    categoriesRest: "genre.",
    categoriesCta: "Apple Books ↗",
    categoriesHint: "Pick a genre to see books Apple Books files under it, right here.",
    openParentCategory: (label: string) => `Browse ${label}`,
    showAllCategories: "Show all genres",
    showFewerCategories: "Show featured",
    previous: "Previous",
    next: "Next",
    search: "Search by title or author",
    placeholder: "Title or author",
    submit: "Search",
    loading: "Finding books…",
    empty: "No books found. Try another title or author.",
    error: "Book information is unavailable. Please try again shortly.",
    detail: "About this book",
    buy: "View on Apple Books",
    close: "Close",
    attribution:
      "Book details and covers are provided by Apple Books. See the store page for current information.",
    backToShelves: "Back to shelves",
    result: "Search results",
    pageLabel: (page: number, count: number) => `Page ${page} · ${count} books`,
  },
  ja: {
    introduction: "エッセイや小説、散歩・休息・季節をテーマにした本を Apple Books の書籍情報から探せます。タイトルや著者で検索したり、気分に合う本棚から次の一冊を選んだりできます。",
    heroLine1: "今日の一節を",
    heroAccent: "本棚に",
    heroRest: "残してみる。",
    shelvesLine1: "一日のリズムに合う",
    shelvesAccent: "本棚を",
    shelvesRest: "ひらく。",
    shelvesCta: "テーマ別に見る",
    topicsLabel: "テーマ",
    rowMore: "20冊を見る",
    categoriesLine1: "Apple Books を",
    categoriesAccent: "ジャンル別に",
    categoriesRest: "探す。",
    categoriesCta: "Apple Books ↗",
    categoriesHint: "ジャンルを選ぶと、Apple Books でそのジャンルに分類された本をこの場で表示します。",
    openParentCategory: (label: string) => `${label} の本を見る`,
    showAllCategories: "すべてのジャンル",
    showFewerCategories: "主なジャンルのみ",
    previous: "前へ",
    next: "次へ",
    search: "タイトルまたは著者名で検索",
    placeholder: "タイトル・著者",
    submit: "検索",
    loading: "本を読み込んでいます…",
    empty: "見つかりませんでした。別のキーワードで検索してください。",
    error: "書籍情報を読み込めませんでした。しばらくしてからお試しください。",
    detail: "この本について",
    buy: "Apple Booksで見る",
    close: "閉じる",
    attribution:
      "書籍情報と表紙は Apple Books から提供されています。最新情報はストアページをご確認ください。",
    backToShelves: "本棚へ戻る",
    result: "検索結果",
    pageLabel: (page: number, count: number) => `${page}ページ · ${count}冊`,
  },
  "zh-TW": {
    introduction: "透過 Apple Books 的書籍資訊探索散文、小說、散步、休息與季節主題。可以查找書名或作者，也可以從符合當下心情的主題書架挑選下一本書。",
    heroLine1: "把今日的句子",
    heroAccent: "留在",
    heroRest: "書架上。",
    shelvesLine1: "依循日常節奏",
    shelvesAccent: "打開",
    shelvesRest: "書架。",
    shelvesCta: "依主題瀏覽",
    topicsLabel: "主題",
    rowMore: "看 20 本結果",
    categoriesLine1: "依類別探索",
    categoriesAccent: "Apple Books",
    categoriesRest: "書單。",
    categoriesCta: "Apple Books ↗",
    categoriesHint: "點選類別，即可在頁內瀏覽 Apple Books 歸在該類別的繁體中文書籍。",
    openParentCategory: (label: string) => `瀏覽${label}`,
    showAllCategories: "顯示全部類別",
    showFewerCategories: "只看主要類別",
    previous: "上一頁",
    next: "下一頁",
    search: "搜尋書名或作者",
    submit: "搜尋",
    loading: "正在載入書籍…",
    empty: "沒有可顯示的書籍，請嘗試其他關鍵字。",
    error: "目前無法載入書籍資訊，請稍後再試。",
    detail: "書籍介紹",
    buy: "前往 Apple Books 查看",
    close: "關閉",
    attribution:
      "書籍資訊與封面由 Apple Books 提供。最新資訊請參考商店頁面。",
    backToShelves: "返回書架",
    result: "搜尋結果",
    pageLabel: (page: number, count: number) => `第 ${page} 頁 · ${count} 本`,
  },
} as const;

function formatPubDate(raw: string | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (digits.length >= 6) {
    return `${digits.slice(0, 4)}.${digits.slice(4, 6)}`;
  }
  return raw;
}

function BookCoverImage({
  src,
  alt,
  priority = false,
}: {
  src: string;
  alt: string;
  priority?: boolean;
}) {
  const [failedUrl, setFailedUrl] = useState("");
  const fallback = src.includes(".mzstatic.com/") ? src.replace("/600x600bb.jpg", "/100x100bb.jpg") : src;
  const url = failedUrl === src ? fallback : src;
  const [failedFallback, setFailedFallback] = useState("");
  if (!url || failedFallback === url || (failedUrl === src && fallback === src)) {
    return (
      <span className={styles.missingCover}>
        {alt}
      </span>
    );
  }

  return (
    <span className={styles.coverPicture}>
      <Image
        src={url}
        alt={alt}
        width={300}
        height={420}
        priority={priority}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        unoptimized
        onError={() => { if (url === src) setFailedUrl(src); else setFailedFallback(url); }}
        className={styles.cover}
      />
    </span>
  );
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
    if (!showControls) return;
    const el = scrollRef.current;
    if (!el) return;

    let paused = false;
    const pause = () => {
      paused = true;
    };
    const resume = () => {
      paused = false;
    };

    const advance = () => {
      if (paused) return;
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
                  <BookCoverImage
                    src={book.coverUrl}
                    alt={book.title}
                  />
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
  provider: InitialLibraryData["provider"];
  picker: boolean;
  labels: {
    close: string;
    detail: string;
    buy: string;
    attribution: string;
  };
  onClose: () => void;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const [book, setBook] = useState(summary);
  const [section, setSection] = useState<"content" | "author" | null>(null);
  const [extra, setExtra] = useState("");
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
      }).catch(() => {});
    return () => controller.abort();
  }, [provider, summary]);

  useEffect(() => {
    if (!section) return;
    const controller = new AbortController();
    fetch(`/api/pokitstory-books?operation=${section}&query=${summary.itemId}`, { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!controller.signal.aborted) setExtra(sanitizeBookText(data.text) || "등록된 정보가 없습니다.");
      }).catch(() => { if (!controller.signal.aborted) setExtra("정보를 불러오지 못했습니다."); });
    return () => controller.abort();
  }, [section, summary.itemId]);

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
              <BookCoverImage src={book.coverUrl} alt={book.title} />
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
            <p className={styles.ruled}>{book.description || labels.attribution}</p>
          </div>
          {provider === "yes24" && (
            <div className={styles.extra}>
              <div className="flex gap-3">
                {(["content", "author"] as const).map(key => (
                  <button key={key} type="button" aria-expanded={section === key}
                    className={cn(styles.strip, styles.mint)}
                    onClick={() => { setExtra("불러오는 중…"); setSection(section === key ? null : key); }}>
                    {key === "content" ? "목차" : "저자 소개"}
                    <span aria-hidden="true">{section === key ? "−" : "+"}</span>
                  </button>
                ))}
              </div>
              {section && <p aria-live="polite" className={styles.ruled}>{extra}</p>}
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
                {{ ko: "이 책 선택", en: "Select this book", ja: "この本を選ぶ", "zh-TW": "選擇此書" }[locale]}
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

const chartLabels = {
  "ko": {
    "bestsellerRealtime": "실시간 베스트셀러",
    "bestseller": "종합 베스트셀러",
    "bestsellerDaily": "일간 베스트셀러",
    "bestsellerMonthly": "월간 베스트셀러",
    "bestsellerSteady": "스테디셀러",
    "bestsellerDeal": "특가 베스트셀러",
    "newproduct": "신간",
    "newproductAttention": "주목할 신간"
  },
  en: { toppaidebooks: "Top paid books", topfreeebooks: "Top free books" },
  ja: { toppaidebooks: "有料ランキング", topfreeebooks: "無料ランキング" },
  "zh-TW": { topfreeebooks: "免費圖書排行" },
} as const;

function LibraryCharts({ locale, onSelect, category, initialChart = null }: { initialChart?: LibraryBook[] | null; category?: { id: string; label: string }; locale: Locale; onSelect: (book: LibraryBook) => void }) {
  const labels = chartLabels[locale];
  const categoryId = category?.id;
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
  }, [feed, attempt, locale, categoryId, defaultFeed, initialChart]);
  const heading = category ? category.label + " 주목할 신간" : { ko: "YES24 국내도서 순위", en: "Apple Books charts", ja: "Apple Books ランキング", "zh-TW": "Apple Books 圖書排行榜" }[locale];
  return <section id={category ? "category-new-books" : "library-charts"} className={cn(category ? "my-5" : styles.chartSheet, styles.scrollTarget)}>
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
          <summary ref={chartTrigger} aria-label={`${heading}: ${chartLabels.ko[feed as keyof typeof chartLabels.ko]}`} className={styles.sort}>
            {chartLabels.ko[feed as keyof typeof chartLabels.ko]}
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
    {failed ? <button onClick={() => setAttempt(n => n + 1)} className="py-2 text-sm underline">{copy[locale].error} ↻</button>
      : books === null ? <p role="status" className={category ? undefined : styles.chart}>{copy[locale].loading}</p>
      : books.length === 0 ? <p>{ { ko: "집계된 도서가 없습니다.", en: "No chart entries available.", ja: "ランキングはまだありません。", "zh-TW": "尚無排行資料。" }[locale] }</p>
      : !category ? (
        <div className={styles.chart}>
          <button type="button" onClick={() => onSelect(books[0])} className={styles.lead}>
            <span className={styles.leadCover}>
              <strong className={styles.rank}>{books[0].rank || 1}</strong>
              <BookCoverImage priority src={books[0].coverUrl.replace(/^https:\/\/image\.yes24\.com\/goods\/(\d+)\/L$/, "https://image.yes24.com/goods/$1/XL")} alt="" />
            </span>
            <span className={styles.bookTitle}>{sanitizeBookText(books[0].title)}</span>
            <span className={styles.author}>{books[0].author}</span>
          </button>
          <ol key={feed} start={2} className={cn(styles.ranking, "library-scrollbar")}>
            {books.slice(1).map((book, index) => (
              <li key={book.itemId}>
                <button type="button" onClick={() => onSelect(book)}>
                  <span className={styles.thumbnail}><BookCoverImage src={book.coverUrl} alt="" /></span>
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
                  <BookCoverImage src={book.coverUrl} alt={book.title} />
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
}

export function LibraryExperience({
  locale,
  initialData,
  initialChart,
}: {
  initialChart: LibraryBook[] | null;
  locale: Locale;
  initialData: InitialLibraryData;
}) {
  const t = copy[locale];
  const [picker, setPicker] = useState(false);
  useEffect(() => {
    setPicker(new URLSearchParams(window.location.search).get("picker") === "1" && !!window.ReactNativeWebView?.postMessage);
  }, []);
  const searchSectionRef = useRef<HTMLElement>(null);
  const categoriesSectionRef = useRef<HTMLElement>(null);

  const [selected, setSelected] = useState<LibraryBook | null>(null);
  const [books, setBooks] = useState<LibraryBook[]>([]);
  const [query, setQuery] = useState("");
  const [showAllGroups, setShowAllGroups] = useState(false);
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

  const { provider, shelves, categoryGroups } = initialData;
  const isAppleBooks = provider === "apple-books";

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
    setQuery("");
    setListing({ query: "", page: 1 });
    setBooks([]);
    setFailed(false);
    setHasMore(false);
  }

  return (
    <main className={styles.main}>
      <section className={cn(monoContainer, styles.hero)}>
        <h1>
          {locale === "ko" ? <span className={styles.marker}>오늘의 서재</span> : (
            <>
              <span>{t.heroLine1} </span>
              <span className={styles.marker}>{t.heroAccent} {t.heroRest}</span>
            </>
          )}
        </h1>
        <p className="mt-3 max-w-prose leading-relaxed text-muted" data-hide-in-pokit-app>
          {t.introduction}
        </p>
      </section>

      <div className={monoContainer} data-hide-in-pokit-app>
        <AppPromotion locale={locale} placement="library-top" />
      </div>

      {/* Search */}
      <section
        ref={searchSectionRef}
        className={styles.scrollTarget}
        aria-label={t.search}
      >
        <div className={monoContainer}>
          <div className={styles.searchSlip}>
            <form onSubmit={submitSearch} className={styles.search}>
              <label className="sr-only" htmlFor="library-search">
                {t.search}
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
                placeholder={"placeholder" in t ? t.placeholder : t.search}
                enterKeyHint="search"
              />
              {listing.query ? (
                <button
                  type="button"
                  onClick={clearSearch}
                  className={styles.clear}
                  aria-label={t.backToShelves}
                >
                  ×
                </button>
              ) : null}
              <button
                type="submit"
                disabled={!query.trim() || loading}
                className={styles.searchSubmit}
              >
                <span className={styles.marker}>{t.submit}</span>
              </button>
            </form>

            <div className={styles.topics}>
              <div className={cn(styles.tabs, "scrollbar-hide")} role="group" aria-label={t.topicsLabel}>
                {shelves.map((shelf) => {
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

              {categoryGroups.length > 0 ? (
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
                  {t.shelvesCta} ↓
                </button>
              ) : null}
            </div>
          </div>

          {/* ── Active Search Results (20 books / page) ── */}
          {listing.query ? (
            <div ref={resultsRef} style={loading && pendingHeight ? { height: pendingHeight, overflow: "clip" } : undefined} className="mt-8">
              <div className={styles.resultsHeader}>
                <div>
                  <p className="m-0 text-green">
                    {t.result}
                    {books.length > 0
                      ? ` · ${t.pageLabel(shownPage, books.length)}`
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
                  ← {t.backToShelves}
                </button>
              </div>

              {loading && !books.length ? (
                <p role="status" className="py-2 text-muted">
                  {t.loading}
                </p>
              ) : failed && !books.length ? (
                <p
                  role="alert"
                  className={styles.notice}
                >
                  {t.error}
                </p>
              ) : books.length === 0 ? (
                <p className={styles.notice}>
                  {t.empty}
                </p>
              ) : (
                <ul className="m-0 grid list-none grid-cols-2 gap-x-3.5 gap-y-6 p-0 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {books.map((book) => (
                    <li key={book.itemId}>
                      <button
                        type="button"
                        onClick={() => setSelected(book)}
                        className="flex w-full flex-col text-left"
                      >
                        <span className={styles.coverSlot}>
                          <BookCoverImage
                            src={book.coverUrl}
                            alt={book.title}
                          />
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

              {failed && books.length > 0 && <p role="alert">{t.error}</p>}
              {(shownPage > 1 || hasMore) ? (
                <div aria-busy={loading} className="relative mt-7 flex items-center justify-center gap-1 font-sans text-sm text-ink">
                  <button
                    type="button"
                    className={styles.arrow}
                    aria-label={t.previous}
                    disabled={loading || shownPage === 1}
                    onClick={() => runSearch(listing.query, shownPage - 1, listing.genreId)}
                  >
                    ←
                  </button>
                  {loading && <span role="status" className="absolute bottom-full mb-1 rounded bg-white px-2 text-xs">{t.loading}</span>}
                  {Array.from({ length: Math.min(5, totalPages - firstPage + 1) }, (_, i) => firstPage + i).map(n => (
                    <button key={n} type="button" disabled={loading || n === shownPage} aria-current={n === shownPage ? "page" : undefined}
                      className={styles.pageNumber}
                      onClick={() => runSearch(listing.query, n, listing.genreId)}>{n}</button>
                  ))}
                  <button
                    type="button"
                    className={styles.arrow}
                    aria-label={t.next}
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

      <LibraryCharts initialChart={initialChart} key={locale} locale={locale} onSelect={setSelected} />

      {/* Curated shelves */}
      {shelves.some((s) => s.books.length > 0) ? (
        <section
          className="mt-3"
          aria-labelledby="library-shelves-heading"
        >
          <div className={monoContainer}>
            <h2 id="library-shelves-heading" className={styles.shelvesHeading}>
              {locale === "ko" ? "주제별 책장" : <>{t.shelvesLine1} {t.shelvesAccent} {t.shelvesRest}</>}
            </h2>

            <div>
              {shelves.map((shelf, index) => (
                <LibraryShelfRow
                  key={shelf.id}
                  section={shelf}
                  moreLabel={t.rowMore}
                  prevLabel={`${shelf.name} ${t.previous}`}
                  nextLabel={`${shelf.name} ${t.next}`}
                  onSelectBook={setSelected}
                  onSearchShelf={(shelfQuery) => runSearch(shelfQuery, 1)}
                  autoplayOffsetMs={(index + 1) * 1000}
                />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* Categories and genres */}
      {categoryGroups.length > 0 ? (
        <section
          ref={categoriesSectionRef}
          id="library-categories"
          className={cn(styles.scrollTarget, "mt-16 max-nav:mt-12")}
          aria-labelledby="library-categories-heading"
        >
          <div className={monoContainer}>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="library-categories-heading" className={styles.heading}>
                  {t.categoriesLine1} {t.categoriesAccent} {t.categoriesRest}
                </h2>
                <p className="mt-2 text-muted">
                  {t.categoriesHint}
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
                {t.categoriesCta}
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
                      ? t.showFewerCategories
                      : `${t.showAllCategories} (${categoryGroups.length})`}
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
                        {t.openParentCategory(activeGroup.label)} →
                      </button>
                    ) : (
                      <a
                        href={yes24CategoryHref(activeGroup.id)}
                        target="_blank"
                        rel="noreferrer"
                        className={styles.link}
                      >
                        {t.openParentCategory(activeGroup.label)} ↗
                      </a>
                    )}
                  </div>

                  {!isAppleBooks && <LibraryCharts locale={locale} key={subCategory?.id ?? activeGroup.id} category={subCategory ?? activeGroup} onSelect={setSelected} />}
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
        </section>
      ) : null}

      <div className={cn(monoContainer, "mt-10")}>
        <p className="m-0 leading-relaxed text-muted">
          {t.attribution}
        </p>
      </div>

      <LibraryGuide locale={locale} previewOpen={!!selected} />

      {selected ? (
        <BookPreviewModal
          key={provider + selected.itemId}
          provider={provider}
          locale={locale}
          picker={picker}
          book={selected}
          labels={{
            close: t.close,
            detail: t.detail,
            buy: t.buy,
            attribution: t.attribution,
          }}
          onClose={() => setSelected(null)}
        />
      ) : null}
    </main>
  );
}
