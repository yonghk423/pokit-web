import { PillButton } from "./pill-button";
import { useId } from "react";
import Link from "next/link";

import type { Locale } from "@/i18n/config";
import { createTranslator } from "@/i18n/create-translator";
import type { ArchiveMessages } from "@/i18n/get-archive-messages";
import { withLocale } from "@/lib/locale-path";
import { articlesArchiveHref, type ArchiveSort } from "@/sanity/lib/articles";

type Props = {
  locale: Locale;
  messages: ArchiveMessages;
  q?: string;
  category?: string;
  section?: string;
  sort?: ArchiveSort;
};

export function ArticlesArchiveSearch({
  locale,
  messages,
  q,
  category,
  section,
  sort = "newest",
}: Props) {
  const searchId = useId();
  const t = createTranslator(messages);
  const trimmed = q?.trim();

  return (
    <form
      className="mt-7"
      action={withLocale(locale, "/articles")}
      method="get"
    >
      {section && <input type="hidden" name="section" value={section} />}
      {category && <input type="hidden" name="category" value={category} />}
      {sort === "oldest" && <input type="hidden" name="sort" value="oldest" />}
      <label
        className="mb-2 block font-sans text-[0.72rem] font-semibold tracking-[0.06em] text-muted uppercase"
        htmlFor={searchId}
      >
        {t("검색")}
      </label>
      <div className="flex max-w-xl gap-2">
        <input
          key={trimmed ?? ""}
          id={searchId}
          data-pokit-pin-anchor="archive-search-input"
          name="q"
          type="search"
          defaultValue={trimmed ?? ""}
          placeholder={t("제목, 설명, 키워드")}
          autoComplete="off"
          className="min-w-0 flex-1 rounded-full border border-ink/12 bg-white px-5 py-3 font-sans text-[0.92rem] text-ink outline-none transition-colors placeholder:text-muted/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        />
        <PillButton type="submit" className="shrink-0 px-5 py-3 text-[0.85rem]">
          {t("검색")}
        </PillButton>
      </div>
      {trimmed && (
        <p className="mt-3 mb-0 font-sans text-[0.85rem]">
          <Link
            href={articlesArchiveHref(
              locale,
              1,
              category,
              undefined,
              section,
              sort,
            )}
            className="font-semibold text-ink underline decoration-ink/25 underline-offset-[0.2em] hover:decoration-ink"
          >
            {t("검색 초기화")}
          </Link>
        </p>
      )}
    </form>
  );
}
