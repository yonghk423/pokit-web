import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AppPromotion } from "@/components/app-promotion";
import { ArticleBody } from "@/components/article-body";
import { JsonLd } from "@/components/json-ld";
import { appName, site, siteName } from "@/config/site";
import { isLocale, type Locale } from "@/i18n/config";
import { createTranslator } from "@/i18n/create-translator";
import { getAppPageMessages } from "@/i18n/get-app-page-messages";
import { articleSeo } from "@/lib/article-seo";
import { cn, narrowContainer } from "@/lib/cn";
import { formatPublishedLabel } from "@/lib/format-published";
import { breadcrumbJsonLd } from "@/lib/json-ld";
import { coverImageUrl } from "@/sanity/image";
import { localeAlternates, localeOpenGraph, localeToIntl, withLocale } from "@/lib/locale-path";
import { getArticleBySlug } from "@/sanity/lib/article";

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  if (!isLocale(rawLocale)) return { title: "Story" };
  const article = await getArticleBySlug(slug, rawLocale);
  if (!article?.appStory || !article.publishedAt || !article.body?.length) return { title: "Story not found" };
  const { availableLocales, contentLocale, indexable, title, description } = articleSeo(article, rawLocale);
  const canonicalPath = `/app/daylight-story/${slug}`;
  const alternates = localeAlternates(rawLocale, canonicalPath, { availableLocales });
  const coverImage = coverImageUrl(article.coverImage, 1200, 630) ?? undefined;
  return {
    title: `${title} | ${appName(rawLocale)}`,
    description,
    alternates,
    robots: !indexable ? { index: false, follow: true } : undefined,
    openGraph: {
      title,
      description,
      type: "article",
      siteName: siteName(),
      url: alternates.canonical,
      publishedTime: article.publishedAt,
      modifiedTime: article._updatedAt,
      locale: localeOpenGraph(contentLocale),
      images: coverImage
        ? [{ url: coverImage, width: 1200, height: 630, alt: article.imageAlt }]
        : undefined,
    },
    twitter: {
      card: coverImage ? "summary_large_image" : "summary",
      title,
      description,
      images: coverImage ? [coverImage] : undefined,
    },
  };
}

export default async function DaylightStoryArticlePage({ params }: Props) {
  const { locale: rawLocale, slug } = await params;
  if (!isLocale(rawLocale)) notFound();
  const locale: Locale = rawLocale;
  const [article, messages] = await Promise.all([
    getArticleBySlug(slug, locale),
    getAppPageMessages(locale),
  ]);
  if (!article?.appStory || !article.publishedAt || !article.body?.length) notFound();
  const t = createTranslator(messages);
  const { contentLocale } = articleSeo(article, locale);
  const canonicalUrl = `${site.siteUrl}${withLocale(locale, `/app/daylight-story/${slug}`)}`;
  const coverImage = coverImageUrl(article.coverImage, 1200, 630) ?? undefined;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: articleSeo(article, locale).description,
    inLanguage: localeToIntl(contentLocale),
    datePublished: article.publishedAt,
    dateModified: article._updatedAt ?? article.publishedAt,
    image: coverImage,
    url: canonicalUrl,
    mainEntityOfPage: { "@type": "WebPage", "@id": canonicalUrl },
    author: {
      "@type": "Organization",
      name: siteName(),
      url: site.siteUrl,
    },
    publisher: {
      "@type": "Organization",
      name: siteName(),
      url: site.siteUrl,
      logo: {
        "@type": "ImageObject",
        url: `${site.siteUrl}/pokit-logo.png`,
      },
    },
  };
  const breadcrumb = breadcrumbJsonLd(
    [
      { name: siteName(), path: "/" },
      { name: appName(locale), path: "/app" },
      { name: t("심심할 때 읽기 좋은 이야기"), path: "/app/daylight-story" },
      { name: article.title, path: `/app/daylight-story/${slug}` },
    ],
    locale,
  );

  return (
    <>
      <main className={cn(narrowContainer, "py-10 pb-20 max-nav:py-8 max-nav:pb-14")}>
        <article>
          <nav aria-label={t("이야기 목록으로")}>
            <Link
              href={withLocale(locale, "/app/daylight-story")}
              className="button-pill label-caps mb-10 inline-flex items-center px-4 py-2 max-nav:mb-8"
            >
              ← {t("이야기 목록으로")}
            </Link>
          </nav>

          <header className="mb-10 max-nav:mb-8">
            <p className="m-0 mb-4 label-caps text-green">
              {article.kicker || t("일기와 메모")}
            </p>
            <h1 className="m-0 font-sans text-[clamp(1.75rem,3.25vw,2.65rem)] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink">
              {article.title}
            </h1>
            {article.description ? (
              <p className="mt-5 mb-0 font-sans text-[1.05rem] leading-[1.65] text-muted">
                {article.description}
              </p>
            ) : null}
            {article.publishedAt ? (
              <p className="mt-5 mb-0 label-caps text-muted">
                <time dateTime={article.publishedAt}>
                  {formatPublishedLabel(article.publishedAt, locale)}
                </time>
              </p>
            ) : null}
          </header>

          <div className="prose font-sans text-ink">
            <ArticleBody value={article.body} />
          </div>

          <AppPromotion locale={locale} />

          <p className="mt-12 mb-0 border-t border-ink/10 pt-8 font-sans text-[0.9rem] leading-relaxed text-muted">
            {t("Daylight에서 일기와 메모를 남기는 방법을 함께 살펴봐요.")}
          </p>
        </article>
      </main>
      <JsonLd data={jsonLd} />
      <JsonLd data={breadcrumb} />
    </>
  );
}
