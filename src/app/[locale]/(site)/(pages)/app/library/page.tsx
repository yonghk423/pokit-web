import { cn, monoContainer } from "@/lib/cn";
import { createTranslator } from "@/i18n/create-translator";
import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AppPromotion } from "@/components/app-promotion";
import { JsonLd } from "@/components/json-ld";
import { appName, siteName } from "@/config/site";
import { isLocale, type Locale } from "@/i18n/config";
import { breadcrumbJsonLd, libraryCollectionJsonLd } from "@/lib/json-ld";
import {
  getInitialLibraryChart,
  getLibraryCategoryGroups,
  getLibraryShelves,
  getLibraryTopics,
  type LibraryShelfSection,
} from "@/lib/library-shelves";
import { localeAlternates, localeOpenGraph } from "@/lib/locale-path";
import { yourdayFont } from "@/lib/yourday-font";
import "./library.css";
import { getLibraryMessages } from "@/i18n/get-library-messages";
import { LibraryExperience } from "./library-experience";

// Share one page per locale. WebView and picker state belong to the browser.
export const dynamic = "force-static";
export const revalidate = 300; // Match the shortest data interval (the chart).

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

async function CollectionSchema({ locale, shelves }: {
  locale: Locale;
  shelves: Promise<LibraryShelfSection[]>;
}) {
  const copy = LIBRARY_COPY[locale];
  return (
    <JsonLd
      data={libraryCollectionJsonLd({
        locale,
        name: copy.title,
        description: copy.description,
        provider: locale === "ko" ? "yes24" : "apple-books",
        books: (await shelves).flatMap(shelf => shelf.books),
      })}
    />
  );
}

export default async function LibraryPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const copy = LIBRARY_COPY[locale];
  const chart = getInitialLibraryChart(locale);
  const shelves = getLibraryShelves(locale);
  const groups = getLibraryCategoryGroups(locale);
  const messages = await getLibraryMessages(locale);
  const t = createTranslator(messages);

  return (
    <div className={cn(yourdayFont.variable, "library-canvas")}>
      <JsonLd
        data={breadcrumbJsonLd(
          [
            { name: siteName(), path: "/" },
            { name: copy.breadcrumb, path: "/app/library" },
          ],
          locale,
        )}
      />
      <LibraryExperience
        cafeEnabled={process.env.NODE_ENV === "development" || (process.env.POKIT_CLOUD_RUN ?? process.env.VERCEL_ENV) === "production"}
        messages={messages}
        hero={
          <section className={cn(monoContainer, "library-hero")}>
            <h1>
              {locale === "ko" ? <span className="library-marker">{t("오늘의 서재")}</span> : (
                <>
                  <span>{t("오늘의 문장을")} </span>
                  <span className="library-marker">{t("서재에")} {t("남겨 봅니다.")}</span>
                </>
              )}
            </h1>
            <p className="mt-3 max-w-prose leading-relaxed text-muted" data-hide-in-pokit-app>
              {t("산문·소설부터 산책·휴식·계절을 주제로 한 책까지, 지금 읽고 싶은 책을 찾아보세요. YES24 도서 정보로 제목과 저자를 검색하고, 주제별 책장에서 다음 한 권을 고를 수 있어요.")}
            </p>
          </section>
        }
        locale={locale}
        topics={getLibraryTopics(locale)}
        chart={chart}
        shelves={shelves}
        groups={groups}
      >
        <div className="library-extras mx-auto max-w-[1120px] px-4 pb-6 nav:px-6">
          <section className="library-featured" aria-labelledby="library-featured-heading">
            <h2 id="library-featured-heading" className="library-heading">{copy.featuredHeading}</h2>
            <p className="mt-3">
              <a className="font-semibold underline underline-offset-4" href={copy.featuredUrl}>
                {copy.featuredTitle}
              </a>
            </p>
            <p className="mt-2 leading-relaxed">{copy.featuredReason}</p>
          </section>
          <AppPromotion locale={locale} placement="library" />
        </div>
      </LibraryExperience>
      <Suspense fallback={null}>
        <CollectionSchema locale={locale} shelves={shelves} />
      </Suspense>
    </div>
  );
}
