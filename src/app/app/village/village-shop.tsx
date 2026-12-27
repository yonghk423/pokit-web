import { Suspense, use, type ReactNode } from "react";
import { BookLoading } from "@/components/daylight-book";
import { PillButton } from "@/components/pill-button";
import type { Locale } from "@/i18n/config";
import type { LibraryMessages } from "@/i18n/get-library-messages";
import type { LibraryBook, LibraryShelfSection, LibraryCategoryGroup } from "@/lib/library-shelves";
import { shelf } from "./sky/shelf";
import type { Preview } from "./book-preview";

type Catalogue = {
  messages: LibraryMessages;
  chart: LibraryBook[] | null;
  shelves: LibraryShelfSection[];
  groups: LibraryCategoryGroup[];
};

// The Village host only permits its own document. Older apps treat every
// "close" message as a request to leave for the reader's personal library.
export async function loadShop(locale: Locale) {
  try {
    const [{ LibraryExperience }, response] = await Promise.all([
      import("@/app/[locale]/(site)/(pages)/app/library/library-experience"),
      fetch("/api/library-catalog/" + locale, { credentials: "omit", signal: AbortSignal.timeout(12000) }),
    ]);
    if (!response.ok) return null;
    const { messages, chart, shelves, groups }: Catalogue = await response.json();
    return {
      LibraryExperience,
      props: {
        locale, messages,
        topics: shelves.map(({ id, name, query, title }) => ({ id, name, query, title })),
        chart: Promise.resolve(chart),
        shelves: Promise.resolve(shelves),
        groups: Promise.resolve(groups),
      },
    };
  } catch {
    return null;
  }
}

type ShopProps = {
  data: ReturnType<typeof loadShop>;
  locale: Locale;
  languagePicker: ReactNode;
  retry: () => void;
  close: () => void;
  previewOpen: boolean;
  preview: (preview: Preview) => void;
};

export function VillageShop(props: ShopProps) {
  return (
    <Suspense fallback={<BookLoading fullscreen label={shelf[props.locale].loading} />}>
      <CatalogueView {...props} />
    </Suspense>
  );
}

function CatalogueView({ data, locale, languagePicker, close, retry, previewOpen, preview }: ShopProps) {
  const catalogue = use(data);
  const t = shelf[locale];
  const back = <PillButton className="min-h-11" onClick={close} leadingIcon="←">{t.cafe}</PillButton>;
  const header = (
    <>
      <div className="flex items-center gap-1">
        <h1 className="text-lg font-semibold">{t.bookshop}</h1>
        {languagePicker}
      </div>
      {back}
    </>
  );
  if (!catalogue) return (
    <main className="library-root village-page" data-locale={locale}>
      <div className="flex flex-wrap items-center justify-between">{header}</div>
      <div role="alert" className="room-pending">
        {t.error} <PillButton onClick={retry}>{t.retry}</PillButton>
      </div>
    </main>
  );
  const { LibraryExperience, props } = catalogue;
  return (
    <div className="library-canvas" inert={previewOpen}>
      <LibraryExperience
        {...props}
        cafeEnabled={false}
        hero={null}
        villageShop={{
          header,
          previewOpen,
          onSelect: ({ itemId, title, author, link, coverUrl, totalPages }) => {
            const trigger = document.activeElement;
            preview({
              trigger: trigger instanceof HTMLButtonElement ? trigger : undefined,
              entry: {
                source: locale === "ko" ? "yes24" : "apple-books",
                book: { itemId, title, author, link, coverUrl, totalPages },
              },
            });
          },
        }}
      >
        {null}
      </LibraryExperience>
    </div>
  );
}
