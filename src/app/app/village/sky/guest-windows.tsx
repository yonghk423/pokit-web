import { useRef, useState } from "react";
import { PillButton, PillLink } from "@/components/pill-button";
import type { Locale } from "@/i18n/config";
import { sanitizeBookText } from "@/lib/library-book-text";
import { Cover, Pending, editionLocale, useWindowBooks } from "./rooms";
import { cafeUrl, shelf } from "./shelf";
import type { Entry, Note } from "../types";
import { storeId } from "../visit";
import "./guest-windows.css";

const copy = {
  ko: {
    shop: "서점 둘러보기",
    community: "커뮤니티",
    more: "전체 글 보기",
    selected: "이 책에 대한 글 보기",
    question: "오늘의 질문",
    prompt: "이 책에서 어떤 문장이 가장 기억에 남았나요?",
  },
  en: {
    shop: "Browse books",
    community: "Community",
    more: "All reviews",
    selected: "Book discussion",
    question: "Today’s reading question",
    prompt: "Which sentence in this book would you like to remember?",
  },
  ja: {
    shop: "書店を見る",
    community: "コミュニティ",
    more: "すべての感想",
    selected: "この本の感想",
    question: "今日の問い",
    prompt: "この本で、ずっと覚えておきたい一文はどれですか？",
  },
  "zh-TW": {
    shop: "逛逛書店",
    community: "社群",
    more: "全部書評",
    selected: "這本書的書評",
    question: "今日閱讀提問",
    prompt: "這本書裡，哪一句話最值得你記住？",
  },
};

function discussion(locale: Locale, entry?: Entry) {
  const store = entry && editionLocale(entry);
  return (
    cafeUrl(store ?? locale, false, store ? entry?.book.itemId : undefined) +
    "#room-reviews"
  );
}

export function GuestWindows({
  locale,
  shop,
  posts,
}: {
  locale: Locale;
  shop: string;
  posts: Note[];
}) {
  const t = copy[locale];
  const labels = shelf[locale];
  const { request, picks, korean } = useWindowBooks(locale);
  const [selected, select] = useState<Entry>();
  const trigger = useRef<HTMLButtonElement | null>(null);
  const visible = selected
    ? posts.filter((row) => storeId(row.entry) === storeId(selected))
    : posts;
  const books: Entry[] = (picks ?? []).slice(0, 3).map((book) => ({
    book,
    source: korean ? "yes24" : "apple-books",
  }));
  const featured = selected ?? books[0];
  const all = discussion(locale);
  return (
    <>
      <div className="guest-windows">
        <section aria-labelledby="guest-shop">
          <div className="guest-heading">
            <h2 id="guest-shop">{labels.bookshop}</h2>
            <PillLink
              href={shop}
              prefetch={false}
              onNavigate={(event) => {
                event.preventDefault();
                window.location.assign(shop);
              }}
            >
              {t.shop} <span aria-hidden="true">↗</span>
            </PillLink>
          </div>
          {books.length ? (
            <div className="guest-shelf">
              {books.map((entry) => {
                const active =
                  !!selected && storeId(selected) === storeId(entry);
                return (
                  <PillButton
                    key={storeId(entry)}
                    className="guest-choice"
                    aria-pressed={active}
                    aria-controls="guest-reviews"
                    title={t.selected}
                    onClick={(event) => {
                      trigger.current = event.currentTarget;
                      select(active ? undefined : entry);
                    }}
                  >
                    <Cover entry={entry} />
                    <strong dir="auto">
                      {sanitizeBookText(entry.book.title)}
                    </strong>
                    <small dir="auto">{entry.book.author}</small>
                    <span className="sr-only">{t.selected}</span>
                  </PillButton>
                );
              })}
            </div>
          ) : (
            <Pending locale={locale} request={request} />
          )}
        </section>
        <section aria-labelledby="guest-community">
          <div className="guest-heading">
            <h2 id="guest-community">{t.community}</h2>
            <PillLink href={all} prefetch={false}>
              {t.more} <span aria-hidden="true">↗</span>
            </PillLink>
          </div>
          <div
            className="guest-notes"
            id="guest-reviews"
            aria-live="polite"
            aria-atomic="true"
          >
            {selected && (
              <div className="guest-filter">
                <PillButton
                  onClick={() => {
                    select(undefined);
                    trigger.current?.focus();
                  }}
                >
                  {labels.all} <span aria-hidden="true">×</span>
                </PillButton>
                <PillLink href={discussion(locale, selected)} prefetch={false}>
                  <bdi>{sanitizeBookText(selected.book.title)}</bdi>
                  <span className="sr-only">{t.selected}</span>{" "}
                  <span aria-hidden="true">↗</span>
                </PillLink>
              </div>
            )}
            {visible.length ? (
              visible.slice(0, 2).map((note) => (
                <PillLink
                  className="guest-review"
                  key={note.id}
                  href={discussion(locale, note.entry)}
                  prefetch={false}
                >
                  <strong dir="auto">
                    {sanitizeBookText(note.entry.book.title)}
                  </strong>
                  <small dir="auto">{note.nickname}</small>
                  <span dir="auto">{note.reason}</span>
                </PillLink>
              ))
            ) : (
              <div className="guest-question">
                <small>{t.question}</small>
                {!selected && featured && (
                  <PillLink
                    href={discussion(locale, featured)}
                    prefetch={false}
                  >
                    <bdi>{sanitizeBookText(featured.book.title)}</bdi>{" "}
                    <span aria-hidden="true">↗</span>
                  </PillLink>
                )}
                <p>{t.prompt}</p>
                <small>{selected ? labels.empty : labels.noReviews}</small>
              </div>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
