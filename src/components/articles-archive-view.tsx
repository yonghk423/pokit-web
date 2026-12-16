"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, type ReactNode } from "react";

import { ArticleArchiveListItem } from "@/components/article-archive-list-item";
import { ArticleCard } from "@/components/article-card";
import type { Locale } from "@/i18n/config";
import type { CategoryLabels } from "@/i18n/category-labels";
import { cn } from "@/lib/cn";
import type { ArchiveSort } from "@/sanity/lib/articles";
import type { ArticleCardData } from "@/sanity/types";

const STORAGE_KEY = "pokit-archive-view";
const STORAGE_EVENT = "pokit-archive-view-change";

type ViewMode = "grid" | "list";

type ArchiveViewLabels = {
  viewModeAria: string;
  viewGrid: string;
  viewList: string;
  sortAria: string;
  sortNewest: string;
  sortOldest: string;
};

type Props = {
  articles: ArticleCardData[];
  promotion?: ReactNode;
  locale: Locale;
  categoryLabels: CategoryLabels;
  labels: ArchiveViewLabels;
  sort: ArchiveSort;
  newestHref: string;
  oldestHref: string;
  /** Embedded previews must not overwrite a reader’s archive preference. */
  storageKey?: string | null;
  defaultView?: ViewMode;
};

function getSnapshot(storageKey: string, defaultView: ViewMode): ViewMode {
  const stored = window.localStorage.getItem(storageKey);
  return stored === "list" || stored === "grid" ? stored : defaultView;
}

function getServerSnapshot(): ViewMode {
  return "grid";
}

function subscribe(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(STORAGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(STORAGE_EVENT, onStoreChange);
  };
}

function selectView(storageKey: string, next: ViewMode) {
  window.localStorage.setItem(storageKey, next);
  window.dispatchEvent(new Event(STORAGE_EVENT));
}

function GridIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <rect x="1" y="1" width="5" height="5" fill="currentColor" />
      <rect x="8" y="1" width="5" height="5" fill="currentColor" />
      <rect x="1" y="8" width="5" height="5" fill="currentColor" />
      <rect x="8" y="8" width="5" height="5" fill="currentColor" />
    </svg>
  );
}

function ListIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <rect x="1" y="2" width="12" height="2" fill="currentColor" />
      <rect x="1" y="6" width="12" height="2" fill="currentColor" />
      <rect x="1" y="10" width="12" height="2" fill="currentColor" />
    </svg>
  );
}

const pillBase =
  "inline-flex items-center gap-2 rounded-full border-0 px-3.5 py-2 font-sans text-[0.78rem] font-semibold tracking-[0.01em] transition-colors";

export function ArticlesArchiveView({
  articles,
  promotion,
  locale,
  categoryLabels,
  labels,
  sort,
  newestHref,
  oldestHref,
  storageKey = STORAGE_KEY,
  defaultView = "grid",
}: Props) {
  const [previewView, setPreviewView] = useState(defaultView);
  const view = useSyncExternalStore(
    subscribe,
    () => storageKey === null ? previewView : getSnapshot(storageKey, defaultView),
    getServerSnapshot,
  );
  function changeView(next: ViewMode) {
    if (storageKey === null) setPreviewView(next);
    else selectView(storageKey, next);
  }

  const cards = articles.map((article) =>
    view === "grid" ? (
      <ArticleCard
        key={article.slug}
        article={article}
        locale={locale}
        categoryLabels={categoryLabels}
        variant="vertical"
      />
    ) : (
      <ArticleArchiveListItem
        key={article.slug}
        article={article}
        locale={locale}
        categoryLabels={categoryLabels}
      />
    ),
  );

  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-4 border-b border-ink/8 pb-5">
        <div
          className="flex items-center gap-1 rounded-full border border-ink/15 bg-[#e1e0dc] p-1 shadow-[0_3px_10px_rgba(24,26,46,0.12)]"
          role="group"
          aria-label={labels.sortAria}
        >
          <Link
            href={newestHref}
            scroll={false}
            className={cn(
              pillBase,
              "no-underline",
              sort === "newest"
                ? "button-selected"
                : "bg-[#f6f5f2] text-ink/75 shadow-[0_1px_4px_rgba(24,26,46,0.12)] hover:bg-white hover:text-ink hover:shadow-[0_2px_6px_rgba(24,26,46,0.16)]",
            )}
            aria-current={sort === "newest" ? "page" : undefined}
          >
            {labels.sortNewest}
          </Link>
          <Link
            href={oldestHref}
            scroll={false}
            className={cn(
              pillBase,
              "no-underline",
              sort === "oldest"
                ? "button-selected"
                : "bg-[#f6f5f2] text-ink/75 shadow-[0_1px_4px_rgba(24,26,46,0.12)] hover:bg-white hover:text-ink hover:shadow-[0_2px_6px_rgba(24,26,46,0.16)]",
            )}
            aria-current={sort === "oldest" ? "page" : undefined}
          >
            {labels.sortOldest}
          </Link>
        </div>

        <div
          className="inline-flex items-center gap-1 rounded-full border border-ink/15 bg-[#e1e0dc] p-1 shadow-[0_3px_10px_rgba(24,26,46,0.12)]"
          role="group"
          aria-label={labels.viewModeAria}
        >
          <button
            type="button"
            className={cn(
              pillBase,
              view === "grid"
                ? "button-selected"
                : "bg-[#f6f5f2] text-ink/75 shadow-[0_1px_4px_rgba(24,26,46,0.12)] hover:bg-white hover:text-ink hover:shadow-[0_2px_6px_rgba(24,26,46,0.16)]",
            )}
              aria-pressed={view === "grid"}
              data-pokit-view="grid"
              onClick={() => changeView("grid")}
          >
            <GridIcon />
            {labels.viewGrid}
          </button>
          <button
            type="button"
            className={cn(
              pillBase,
              view === "list"
                ? "button-selected"
                : "bg-[#f6f5f2] text-ink/75 shadow-[0_1px_4px_rgba(24,26,46,0.12)] hover:bg-white hover:text-ink hover:shadow-[0_2px_6px_rgba(24,26,46,0.16)]",
            )}
              aria-pressed={view === "list"}
              data-pokit-view="list"
              onClick={() => changeView("list")}
          >
            <ListIcon />
            {labels.viewList}
          </button>
        </div>
      </div>

      {view === "grid" ? (
        <div className="grid grid-cols-4 gap-x-4 gap-y-8 max-nav:grid-cols-2 max-archive:grid-cols-1">
          {cards.slice(0, 4)}
          {promotion}
          {cards.slice(4)}
        </div>
      ) : (
        <ul className="m-0 list-none border-t border-ink/10 p-0">
          {cards.slice(0, 3)}
          {promotion && <li data-hide-in-pokit-app className="py-6">{promotion}</li>}
          {cards.slice(3)}
        </ul>
      )}
    </>
  );
}
