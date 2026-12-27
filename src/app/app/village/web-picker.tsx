import { useEffect, useRef, useState } from "react";
import { PillButton } from "@/components/pill-button";
import { translate, type Locale } from "./copy";
import { VillageCover } from "./book-preview";
import type { Entry } from "./types";

// The server re-resolves selected editions against the catalogue before publishing.
export function WebPicker({
  locale,
  choose,
  close,
  disabled,
}: {
  locale: Locale;
  choose: (entry: Entry) => void;
  close?: () => void;
  disabled: boolean;
}) {
  const t = translate(locale);
  const [items, setItems] = useState<Entry[]>([]);
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(0);
  const [more, setMore] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    searchInput.current?.focus();
    return () => controller.current?.abort();
  }, []);
  async function search(query: string, next = 1) {
    if (!query) return;
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    const source = locale === "ko" ? "yes24" : "apple-books";
    const endpoint = locale === "ko" ? "/api/pokitstory-books" : "/api/library-books";
    const params = new URLSearchParams({ operation: "search", query, locale, page: String(next) });
    setError(false);
    setPending(true);
    if (next === 1) {
      setItems([]);
      setMore(false);
      setPage(0);
    }
    try {
      const response = await fetch(endpoint + "?" + params, {
        signal: AbortSignal.any([current.signal, AbortSignal.timeout(12000)]),
      });
      const data = await response.json();
      if (!response.ok || !Array.isArray(data.items)) throw Error();
      if (current.signal.aborted) return;
      const rows: Entry[] = data.items.map(
        ({ itemId, title, author, link, coverUrl, totalPages }: Entry["book"]) => ({
          source,
          book: { itemId, title, author, link, coverUrl, totalPages },
        }),
      );
      setItems((previous) =>
        next === 1
          ? rows
          : [
              ...previous,
              ...rows.filter((row) => !previous.some((existing) => existing.book.itemId === row.book.itemId)),
            ],
      );
      setTerm(query);
      setPage(next);
      setMore(rows.length > 0 && (data.hasMore || next < data.totalPages));
    } catch {
      if (!current.signal.aborted) setError(true);
    } finally {
      if (!current.signal.aborted) setPending(false);
    }
  }
  return (
    <section
      id="review-book-picker"
      className="village-web-picker"
      aria-label={t("findBook")}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !e.nativeEvent.isComposing && !disabled) close?.();
      }}
    >
      <h2>{t("pickReviewBook")}</h2>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          void search(String(new FormData(e.currentTarget).get("query") ?? "").trim());
        }}
      >
        <input
          ref={searchInput}
          type="search"
          name="query"
          maxLength={100}
          placeholder={t("findBook")}
          aria-label={t("findBook")}
          required
        />
        <PillButton disabled={disabled} type="submit">
          {t("searchBook")}
        </PillButton>
        {close && (
          <PillButton type="button" disabled={disabled} onClick={close}>
            {t("cancel")}
          </PillButton>
        )}
      </form>
      {items.map((entry) => (
        <PillButton
          key={entry.book.itemId}
          type="button"
          disabled={disabled}
          className="village-pick-book"
          onClick={() => choose(entry)}
        >
          <VillageCover entry={entry} placement="feed" />
          <span dir="auto">
            {entry.book.title}
            <small>{entry.book.author}</small>
          </span>
        </PillButton>
      ))}
      {error ? (
        <p role="alert">{t("failed")}</p>
      ) : pending ? (
        <p role="status">{t("loading")}</p>
      ) : (
        page > 0 && !items.length && <p role="status">{t("noBooks")}</p>
      )}
      {more && !pending && (
        <PillButton type="button" onClick={() => search(term, page + 1)}>
          {t("more")}
        </PillButton>
      )}
    </section>
  );
}
