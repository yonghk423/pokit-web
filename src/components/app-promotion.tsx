import Image from "next/image";
import Link from "next/link";
import styles from "./app-promotion.module.css";

import calendar from "@/assets/daylight/promotion/calendar-moments.webp";
import editor from "@/assets/daylight/promotion/photo-editor.webp";
import archive from "@/assets/daylight/promotion/year-archive.webp";
import journal from "@/assets/daylight/promotion/diary-words.webp";
import bookshelfEn from "@/assets/daylight/promotion/store-bookshelf-en.webp";
import bookshelfJa from "@/assets/daylight/promotion/store-bookshelf-ja.webp";
import bookshelfKo from "@/assets/daylight/promotion/store-bookshelf-ko.webp";
import bookshelfZhTW from "@/assets/daylight/promotion/store-bookshelf-zh-TW.webp";
import diaryEn from "@/assets/daylight/promotion/store-diary-en.webp";
import diaryJa from "@/assets/daylight/promotion/store-diary-ja.webp";
import diaryKo from "@/assets/daylight/promotion/store-diary-ko.webp";
import diaryZhTW from "@/assets/daylight/promotion/store-diary-zh-TW.webp";
import { appStoreUrl } from "@/config/site";
import type { Locale } from "@/i18n/config";
import { withLocale } from "@/lib/locale-path";

const copy = {
  ko: {
    title: "사진 일기와 독서 기록을 한곳에",
    libraryTitle: "읽은 책을 나만의 서재에 모아보세요",
    intro: "Daylight 살펴보기",
    download: "App Store에서 받기",
    diaryAlt: "Daylight 사진 일기 화면",
    bookshelfAlt: "Daylight 독서 기록과 내 서재 화면",
  },
  en: {
    title: "A photo diary and reading log in one app",
    libraryTitle: "Keep the books you read on your own bookshelf",
    intro: "Explore Daylight",
    download: "Download on the App Store",
    diaryAlt: "Daylight photo diary screen",
    bookshelfAlt: "Daylight reading log and personal bookshelf screen",
  },
  ja: {
    title: "写真日記と読書記録をひとつのアプリで",
    libraryTitle: "読んだ本を自分だけの本棚に",
    intro: "Daylightを見る",
    download: "App Storeでダウンロード",
    diaryAlt: "Daylightの写真日記画面",
    bookshelfAlt: "Daylightの読書記録と本棚の画面",
  },
  "zh-TW": {
    title: "用同一個 App 寫照片日記、做閱讀紀錄",
    libraryTitle: "把讀過的書收進自己的書櫃",
    intro: "認識 Daylight",
    download: "在 App Store 下載",
    diaryAlt: "Daylight 照片日記畫面",
    bookshelfAlt: "Daylight 閱讀紀錄與個人書櫃畫面",
  },
} as const satisfies Record<Locale, unknown>;

const screenshots = {
  ko: { diary: diaryKo, bookshelf: bookshelfKo },
  en: { diary: diaryEn, bookshelf: bookshelfEn },
  ja: { diary: diaryJa, bookshelf: bookshelfJa },
  "zh-TW": { diary: diaryZhTW, bookshelf: bookshelfZhTW },
} as const;

export function AppPromotion({
  locale,
  placement = "article",
}: {
  locale: Locale;
  placement?: "library-top" | "home" | "archive" | "article" | "library";
}) {
  const text = copy[locale];
  const images = screenshots[locale];
  const expanded = placement === "library-top" || placement === "library";
  const imageOrder = expanded
    ? (["bookshelf", "diary"] as const)
    : (["diary", "bookshelf"] as const);

  const gallery = (
    <>
        {imageOrder.map((kind) => (
          <Image
            key={kind}
            src={images[kind]}
            alt={kind === "diary" ? text.diaryAlt : text.bookshelfAlt}
            sizes="(min-width: 640px) 84px, 68px"
            placeholder="blur"
            className="h-36 w-auto shrink-0 rounded-md border border-ink/10 bg-white object-contain sm:h-44"
          />
        ))}
        {expanded && [calendar, editor, archive, journal].map((src) => (
          <Image key={src.src} src={src} alt="" sizes="100px" placeholder="blur"
            className="h-36 w-auto shrink-0 rounded-md border border-ink/10 object-contain sm:h-44" />
        ))}
    </>
  );

  return (
    <aside
      aria-label="Daylight"
      data-hide-in-pokit-app
      className="my-6 grid items-center gap-4 rounded-xl border border-[#d9a0af] bg-[#fae8ec] px-4 py-5 text-ink sm:my-8 sm:grid-cols-[minmax(12rem,1fr)_minmax(0,auto)] sm:gap-6 sm:px-6"
    >
      <div className="min-w-0">
        <p className="m-0 font-sans text-xs font-semibold text-muted">Daylight</p>
        <p className="mb-0 mt-1 font-sans text-lg font-semibold leading-snug tracking-tight sm:text-xl">
          {placement === "library" ? text.libraryTitle : text.title}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <a
            href={appStoreUrl(locale)}
            className="inline-flex min-h-10 items-center gap-0.5 rounded-full bg-ink px-3.5 py-2 text-xs font-semibold text-white no-underline transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            <Image
              src="/apple-logo.png"
              alt=""
              width={24}
              height={24}
              className="size-6 shrink-0 object-contain brightness-0 invert"
            />
            {text.download}
          </a>
          <Link
            href={withLocale(locale, "/app")}
            className="text-xs font-semibold text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            {text.intro}
          </Link>
        </div>
      </div>
      {expanded ? (
        <div
          role="region"
          aria-label="Daylight"
          tabIndex={0}
          className={`${styles.gallery} flex w-full min-w-0 max-w-[26rem] gap-2 overflow-x-auto pb-2 sm:justify-self-end`}
        >
          {gallery}
        </div>
      ) : (
        <div
          role="region"
          aria-label="Daylight"
          tabIndex={0}
          className={`${styles.gallery} flex min-w-0 gap-2 overflow-x-auto pb-2`}
        >
          {gallery}
        </div>
      )}
    </aside>
  );
}
