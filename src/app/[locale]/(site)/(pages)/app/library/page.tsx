import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AppPromotion } from "@/components/app-promotion";
import { JsonLd } from "@/components/json-ld";
import { appName, siteName } from "@/config/site";
import { isLocale } from "@/i18n/config";
import { breadcrumbJsonLd, libraryCollectionJsonLd } from "@/lib/json-ld";
import { getInitialLibraryChart, getInitialLibraryData } from "@/lib/library-shelves";
import { localeAlternates, localeOpenGraph } from "@/lib/locale-path";
import { yourdayFont } from "@/lib/yourday-font";
import styles from "./library.module.css";
import { LibraryExperience } from "./library-experience";

export const revalidate = 1800;

const LIBRARY_COPY = {
  ko: {
    featuredHeading: "책장 속 한 권",
    featuredTitle: "설국",
    featuredUrl: "https://www.yes24.com/product/goods/252513",
    featuredReason: "눈 덮인 온천 마을의 풍경과 짧은 대화에서 여운을 느낄 수 있는 소설이에요. 사건보다 분위기와 문장에 머무르고 싶은 독자에게 어울려요.",
    title: "오늘의 책장",
    description:
      "산문, 소설, 산책과 휴식, 계절의 책을 골라 소개하는 POKIT 책장입니다. 한국어 도서는 YES24 정보를 바탕으로 살펴보고, 사진과 글로 하루를 기록하는 Daylight 앱도 만나보세요.",
    breadcrumb: "책장",
  },
  en: {
    featuredHeading: "A pick from the shelves",
    featuredTitle: "Bad Feminist",
    featuredUrl: "https://books.apple.com/us/book/bad-feminist/id731597025",
    featuredReason: "Roxane Gay uses personal essays and popular culture to examine what we expect of women. Try it if you like starting with a familiar film or book and thinking through the ideas behind it.",
    title: "Your book shelf",
    description:
      "Explore a thoughtful shelf of essays, fiction, walking, rest, and seasonal reads, with English-language book details from Apple Books. Discover POKIT and Daylight, the app for keeping a photo diary of everyday life.",
    breadcrumb: "Book shelf",
  },
  ja: {
    featuredHeading: "本棚からの一冊",
    featuredTitle: "ヴァージニア・ウルフ エッセイ集",
    featuredUrl: "https://books.apple.com/jp/book/%E3%83%B4%E3%82%A1%E3%83%BC%E3%82%B8%E3%83%8B%E3%82%A2-%E3%82%A6%E3%83%AB%E3%83%95-%E3%82%A8%E3%83%83%E3%82%BB%E3%82%A4%E9%9B%86/id6756093316?uo=4",
    featuredReason: "ものを見る角度や文章の運びを一編ずつ味わえるエッセイ集です。短い時間に一編を読み、書き手の視点をじっくり考えたい人に向いています。",
    title: "今日の本棚",
    description:
      "エッセイ、小説、散歩、休息、季節の本を集めたPOKITの本棚です。日本語の書籍情報はApple Booksをもとに紹介します。写真と言葉で日々を記録するDaylightアプリもご覧ください。",
    breadcrumb: "本棚",
  },
  "zh-TW": {
    featuredHeading: "書架選讀",
    featuredTitle: "徐志摩全集(一)散文",
    featuredUrl: "https://books.apple.com/us/book/%E5%BE%90%E5%BF%97%E6%91%A9%E5%85%A8%E9%9B%86-%E4%B8%80-%E6%95%A3%E6%96%87/id1486572676?uo=4",
    featuredReason: "這一冊收錄徐志摩的散文，可以從短篇文字讀出他描寫景物和抒發感受的方式。適合想細讀現代中文散文語感、一次讀一篇的人。",
    title: "今日書架",
    description:
      "POKIT 精選散文、小說、散步、休息與季節主題書籍，繁體中文書籍資訊來自 Apple Books。也歡迎認識 Daylight，以照片和文字記錄日常生活的應用程式。",
    breadcrumb: "書架",
  },
} as const;

const OG_IMAGE = {
  url: "/pokit-logo.png",
  alt: "POKIT",
  width: 512,
  height: 512,
} as const;

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = LIBRARY_COPY[locale];
  const alternates = localeAlternates(locale, "/app/library");
  return {
    title: `${copy.title} | ${appName(locale)}`,
    description: copy.description,
    alternates,
    openGraph: {
      title: `${copy.title} | ${siteName()}`,
      description: copy.description,
      url: alternates.canonical,
      siteName: siteName(),
      locale: localeOpenGraph(locale),
      type: "website",
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary",
      title: `${copy.title} | ${siteName()}`,
      description: copy.description,
      images: [OG_IMAGE.url],
    },
  };
}

export default async function LibraryPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const [initialData, initialChart] = await Promise.all([getInitialLibraryData(locale), getInitialLibraryChart(locale)]);
  const copy = LIBRARY_COPY[locale];
  const books = initialData.shelves.flatMap((shelf) => shelf.books).filter(
    (book, index, all) =>
      all.findIndex((item) => item.itemId === book.itemId) === index,
  );


  return (
    <div className={`${styles.library} ${locale === "ko" ? yourdayFont.variable : ""}`} data-locale={locale}>
      <JsonLd
        data={breadcrumbJsonLd(
          [
            { name: siteName(), path: "/" },
            { name: copy.breadcrumb, path: "/app/library" },
          ],
          locale,
        )}
      />
      <JsonLd
        data={libraryCollectionJsonLd({
          locale,
          name: copy.title,
          description: copy.description,
          provider: initialData.provider,
          books,
        })}
      />
      <LibraryExperience initialChart={initialChart} locale={locale} initialData={initialData} />
      <div className="mx-auto max-w-[1120px] px-4 pb-6 nav:px-6">
        <section className={styles.featured} aria-labelledby="library-featured-heading">
          <h2 id="library-featured-heading" className={styles.heading}>{copy.featuredHeading}</h2>
          <p className="mt-3">
            <a className="font-semibold underline underline-offset-4" href={copy.featuredUrl}>
              {copy.featuredTitle}
            </a>
          </p>
          <p className="mt-2 leading-relaxed">{copy.featuredReason}</p>
        </section>
        <AppPromotion locale={locale} placement="library" />
      </div>
    </div>
  );
}
