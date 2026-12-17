"use client";

import Image from "next/image";
import appleLogo from "@/assets/library-ui/apple-logo-96.webp";
import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./app-promotion.module.css";

import calendar from "@/assets/daylight/promotion/calendar-moments.webp";
import editor from "@/assets/daylight/promotion/photo-editor.webp";
import diaryCollage from "@/assets/daylight/promotion/diary-clothesline.webp";
import diaryGrid from "@/assets/daylight/promotion/diary-moments.webp";
import closeup from "@/assets/daylight/promotion/diary-closeup.webp";
import calendarThemes from "@/assets/daylight/promotion/calendar-themes.webp";
import calendarBright from "@/assets/daylight/promotion/calendar-bright.webp";
import journal from "@/assets/daylight/promotion/diary-words.webp";
import bookshelfEn from "@/assets/daylight/promotion/store-bookshelf-en.webp";
import bookshelfJa from "@/assets/daylight/promotion/store-bookshelf-ja.webp";
import bookshelfKo from "@/assets/daylight/promotion/store-bookshelf-ko.webp";
import bookshelfZhTW from "@/assets/daylight/promotion/store-bookshelf-zh-TW.webp";
import diaryEn from "@/assets/daylight/promotion/store-diary-en.webp";
import diaryJa from "@/assets/daylight/promotion/store-diary-ja.webp";
import diaryKo from "@/assets/daylight/promotion/store-diary-ko.webp";
import diaryZhTW from "@/assets/daylight/promotion/store-diary-zh-TW.webp";
import photoDiaryEn from "@/assets/daylight/promotion/store-photo-diary-en.webp";
import photoDiaryJa from "@/assets/daylight/promotion/store-photo-diary-ja.webp";
import photoDiaryKo from "@/assets/daylight/promotion/store-photo-diary-ko.webp";
import photoDiaryZhTW from "@/assets/daylight/promotion/store-photo-diary-zh-TW.webp";
import { AppStoreQr } from "@/components/app-store-qr";
import { appStoreUrl } from "@/config/site";
import type { Locale } from "@/i18n/config";
import { withLocale } from "@/lib/locale-path";

const copy = {
  ko: {
    home: "사진 한 장으로 시작하는 오늘의 일기",
    homeBody: "사진에 짧은 글을 더하고, 한 달의 기록을 달력으로 펼쳐보세요.",
    stories: "오늘 읽은 이야기, 내 일기에 한 줄로",
    storiesBody: "마음에 남은 생각은 사진 일기에, 읽은 책과 감상은 내 서재에 모아보세요.",
    book: "이 책을 Daylight 서재에 담아보세요",
    bookBody: "앱의 Library 탭에서 ‘책 둘러보기’를 열고 이 책을 찾아 무료로 저장하세요.",
    calendarAlt: "사진으로 채운 Daylight 월간 달력",
    title: "사진 일기와 독서 기록을 한곳에",
    libraryTitle: "읽은 책을 나만의 서재에 모아보세요",
    intro: "Daylight 살펴보기",
    download: "App Store에서 받기",
    diaryAlt: "Daylight 사진 일기 화면",
    bookshelfAlt: "Daylight 독서 기록과 내 서재 화면",
  },
  en: {
    home: "Start a diary with one photo a day",
    homeBody: "Add a few words to a photo and see your month unfold on the calendar.",
    stories: "What stayed with you today?",
    storiesBody: "Jot down a thought in your photo diary. Keep the books you read and your reviews on your shelf.",
    book: "Keep this book on your Daylight shelf",
    bookBody: "In the app, open Library → Book Picks to find and save this book for free.",
    calendarAlt: "Daylight monthly calendar filled with photos",
    title: "A photo diary and reading log in one app",
    libraryTitle: "Keep the books you read on your own bookshelf",
    intro: "Explore Daylight",
    download: "Download on the App Store",
    diaryAlt: "Daylight photo diary screen",
    bookshelfAlt: "Daylight reading log and personal bookshelf screen",
  },
  ja: {
    home: "今日の一枚から始める写真日記",
    homeBody: "写真にひとこと添えて、カレンダーでひと月の思い出を振り返れます。",
    stories: "心に残ったことを、日記にひとこと",
    storiesBody: "記事を読んで感じたことは写真日記に。読んだ本と感想は自分だけの本棚に。",
    book: "この本をDaylightの本棚に",
    bookBody: "アプリの「Library」タブで「本を探す」を開き、この本を無料で追加できます。",
    calendarAlt: "写真が並ぶDaylightの月間カレンダー",
    title: "写真日記と読書記録をひとつのアプリで",
    libraryTitle: "読んだ本を自分だけの本棚に",
    intro: "Daylightを見る",
    download: "App Storeでダウンロード",
    diaryAlt: "Daylightの写真日記画面",
    bookshelfAlt: "Daylightの読書記録と本棚の画面",
  },
  "zh-TW": {
    home: "從今天的一張照片開始寫日記",
    homeBody: "在照片旁寫下幾句話，打開月曆就能回顧整個月的點滴。",
    stories: "讀完今天的故事，寫下一句感想",
    storiesBody: "把觸動你的想法寫進照片日記，將讀過的書和心得收進自己的書櫃。",
    book: "把這本書收進 Daylight 書櫃",
    bookBody: "在 App 的「Library」分頁點選「找書」，找到這本書就能免費收藏。",
    calendarAlt: "排滿照片的 Daylight 月曆",
    title: "用同一個 App 寫照片日記、做閱讀紀錄",
    libraryTitle: "把讀過的書收進自己的書櫃",
    intro: "認識 Daylight",
    download: "在 App Store 下載",
    diaryAlt: "Daylight 照片日記畫面",
    bookshelfAlt: "Daylight 閱讀紀錄與個人書櫃畫面",
  },
} as const satisfies Record<Locale, unknown>;

const screenshots = {
  ko: { diary: diaryKo, bookshelf: bookshelfKo, photoDiary: photoDiaryKo },
  en: { diary: diaryEn, bookshelf: bookshelfEn, photoDiary: photoDiaryEn },
  ja: { diary: diaryJa, bookshelf: bookshelfJa, photoDiary: photoDiaryJa },
  "zh-TW": { diary: diaryZhTW, bookshelf: bookshelfZhTW, photoDiary: photoDiaryZhTW },
} as const;

function PromotionLinks({ locale, downloadOnly = false }: { locale: Locale; downloadOnly?: boolean }) {
  const text = copy[locale];
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
      <a
        href={appStoreUrl(locale)}
        className="inline-flex min-h-10 items-center gap-0.5 rounded-full bg-ink px-3.5 py-2 text-xs font-semibold text-white no-underline transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        <Image
          src={appleLogo.src}
          alt=""
          width={24}
          height={24}
          className="size-6 shrink-0 object-contain brightness-0 invert"
        />
        {text.download}
      </a>
      <AppStoreQr locale={locale} />
      {!downloadOnly && (
        <Link
          href={withLocale(locale, "/app")}
          className="text-xs font-semibold text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {text.intro}
        </Link>
      )}
    </div>
  );
}

type Feature = "home" | "stories" | "book";

function FeaturedPromotion({ locale, placement }: { locale: Locale; placement: Feature }) {
  const text = copy[locale];
  const images = screenshots[locale];
  const isBook = placement === "book";

  return (
    <aside
      aria-label="Daylight"
      data-hide-in-pokit-app
      data-daylight-promotion={placement}
      className={`${styles.feature} ${styles[placement]}`}
    >
      <div className={styles.copy}>
        {!isBook && (
          <div className="flex items-center gap-2 text-lg font-bold tracking-tight">
            <Image src="/daylight/promotion/daylight-calendar-pink-112.webp" width={36} height={36} alt="" className="rounded-lg shadow-sm" />
            Daylight
          </div>
        )}
        <p className={styles.headline}>{text[placement]}</p>
        <p className={styles.caption}>{text[`${placement}Body`]}</p>
        <PromotionLinks locale={locale} downloadOnly={isBook} />
      </div>
      <div className={styles.art}>
        {!isBook && (
          <span><Image src={images.photoDiary} alt={text.diaryAlt} placeholder="blur" /></span>
        )}
        {placement === "home" && (
          <span><Image src={calendarBright} alt={text.calendarAlt} placeholder="blur" /></span>
        )}
        <span><Image src={images.bookshelf} alt={text.bookshelfAlt} placeholder="blur" /></span>
      </div>
    </aside>
  );
}

export function AppPromotion({
  locale,
  placement = "article",
}: {
  locale: Locale;
  placement?: Feature | "library-top" | "archive" | "article" | "library";
}) {
  const text = copy[locale];
  const images = screenshots[locale];
  const expanded = placement === "library-top" || placement === "library";
  const pathname = usePathname();
  if (placement === "home" || placement === "stories" || placement === "book") {
    return <FeaturedPromotion locale={locale} placement={placement} />;
  }
  const orderedScreens = [
    { src: calendar, alt: "" },
    { src: calendarBright, alt: "" },
    { src: diaryCollage, alt: "" },
    { src: journal, alt: "" },
    { src: images.bookshelf, alt: text.bookshelfAlt },
    { src: editor, alt: "" },
    { src: images.diary, alt: text.diaryAlt },
    { src: calendarThemes, alt: "" },
    { src: diaryGrid, alt: "" },
    { src: closeup, alt: "" },
  ];

  // Vary the selection by page while preserving the reference order and SSR output.
  let seed = 2166136261;
  for (const char of pathname ?? locale) {
    seed = Math.imul(seed ^ char.charCodeAt(0), 16777619) >>> 0;
  }
  const indexes = orderedScreens.map((_, index) => index);
  for (let index = indexes.length - 1; index > 0; index--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const swap = seed % (index + 1);
    [indexes[index], indexes[swap]] = [indexes[swap], indexes[index]];
  }
  const start = placement === "library" ? 5 : 0;
  const gallery = indexes.slice(start, start + 5).sort((a, b) => a - b).map((index) => {
    const { src, alt } = orderedScreens[index];
    return (
      <Image
        key={src.src}
        src={src}
        alt={alt}
        sizes="(min-width: 640px) 84px, 68px"
        placeholder="blur"
        className={`h-36 w-auto shrink-0 rounded-md border border-ink/10 bg-white object-contain ${expanded ? "sm:h-auto sm:w-full" : "sm:h-44"}`}
      />
    );
  });

  return (
    <aside
      aria-label="Daylight"
      data-hide-in-pokit-app
      className={`my-6 grid items-center gap-4 rounded-xl border border-[#d9a0af] bg-[#fae8ec] px-4 py-5 text-ink sm:my-8 sm:gap-6 sm:px-6 ${expanded ? "sm:grid-cols-[minmax(12rem,1fr)_minmax(0,28rem)]" : "sm:grid-cols-[minmax(12rem,1fr)_minmax(0,auto)]"}`}
    >
      <div className="min-w-0">
        <p className="m-0 font-sans text-xs font-semibold text-muted">Daylight</p>
        <p className="mb-0 mt-1 font-sans text-lg font-semibold leading-snug tracking-tight sm:text-xl">
          {placement === "library" ? text.libraryTitle : text.title}
        </p>
        <PromotionLinks locale={locale} />
      </div>
      {expanded ? (
        <div
          role="region"
          aria-label="Daylight"
          tabIndex={0}
          className={`${styles.gallery} flex w-full min-w-0 max-w-[28rem] gap-2 overflow-x-auto pb-2 sm:grid sm:grid-cols-5 sm:justify-self-end sm:overflow-visible sm:pb-0`}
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
