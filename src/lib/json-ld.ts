import { appName, appStoreUrl, site, siteName } from "@/config/site";
import type { Locale } from "@/i18n/config";
import { localeToIntl } from "@/i18n/config";
import { articlePath } from "@/lib/article-path";
import { withLocale } from "@/lib/locale-path";
import type { LibraryBook, LibraryProvider } from "@/lib/library-shelves";

const publisher = () => ({
  "@type": "Organization" as const,
  name: siteName(),
  url: site.siteUrl,
  logo: {
    "@type": "ImageObject" as const,
    url: `${site.siteUrl}/pokit-logo.png`,
  },
});

export function websiteJsonLd(description: string, locale: Locale) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: siteName(),
    url: site.siteUrl,
    description,
    inLanguage: localeToIntl(locale),
    publisher: publisher(),
    about: {
      "@type": "SoftwareApplication",
      "@id": `${site.siteUrl}/#daylight`,
      name: appName(locale),
      url: `${site.siteUrl}${withLocale(locale, "/app")}`,
    },
  };
}

/** The app is a distinct entity from the POKIT editorial website. */
export function appJsonLd(params: {
  description: string;
  locale: Locale;
  featureList: string[];
  screenshots: string[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "@id": `${site.siteUrl}/#daylight`,
    name: appName(params.locale),
    description: params.description,
    url: `${site.siteUrl}${withLocale(params.locale, "/app")}`,
    operatingSystem: "iOS",
    applicationCategory: "Lifestyle",
    downloadUrl: appStoreUrl(params.locale),
    sameAs: appStoreUrl(params.locale),
    featureList: params.featureList,
    screenshot: params.screenshots,
    inLanguage: localeToIntl(params.locale),
    subjectOf: {
      "@type": "WebSite",
      name: siteName(),
      url: site.siteUrl,
    },
  };
}

export function articleJsonLd(params: {
  locale: Locale;
  slug: string;
  title: string;
  description?: string;
  publishedAt?: string;
  modifiedAt?: string;
  imageUrl?: string;
}) {
  const url = `${site.siteUrl}${articlePath(params.locale, params.slug)}`;

  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: params.title,
    description: params.description,
    datePublished: params.publishedAt,
    dateModified: params.modifiedAt ?? params.publishedAt,
    inLanguage: localeToIntl(params.locale),
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": url,
    },
    url,
    image: params.imageUrl,
    author: publisher(),
    publisher: publisher(),
  };
}

export function breadcrumbJsonLd(
  items: { name: string; path: string }[],
  locale: Locale,
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: `${site.siteUrl}${withLocale(locale, item.path)}`,
    })),
  };
}

export function briefingCollectionJsonLd(params: {
  locale: Locale;
  path: string;
  name: string;
  description: string;
  items: { headline: string; summary: string; sourceUrl: string }[];
  datePublished?: string;
}) {
  const url = `${site.siteUrl}${withLocale(params.locale, params.path)}`;

  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: params.name,
    description: params.description,
    url,
    inLanguage: localeToIntl(params.locale),
    datePublished: params.datePublished,
    isPartOf: {
      "@type": "WebSite",
      name: siteName(),
      url: site.siteUrl,
    },
    publisher: publisher(),
    mainEntity: {
      "@type": "ItemList",
      itemListElement: params.items.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item.headline,
        description: item.summary,
        url: item.sourceUrl,
      })),
    },
  };
}

export function libraryCollectionJsonLd(params: {
  locale: Locale;
  name: string;
  description: string;
  provider: LibraryProvider;
  books: LibraryBook[];
}) {
  const url = `${site.siteUrl}${withLocale(params.locale, "/app/library")}`;

  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: params.name,
    description: params.description,
    url,
    inLanguage: localeToIntl(params.locale),
    isPartOf: {
      "@type": "WebSite",
      name: siteName(),
      url: site.siteUrl,
    },
    mentions: {
      "@type": "SoftwareApplication",
      "@id": `${site.siteUrl}/#daylight`,
      name: appName(params.locale),
      url: `${site.siteUrl}${withLocale(params.locale, "/app")}`,
    },
    mainEntity: {
      "@type": "ItemList",
      itemListElement: params.books.map((book, index) => ({
        "@type": "ListItem",
        position: index + 1,
        item: {
          "@type": "Book",
          name: book.title,
          author: book.author,
          description: book.description,
          image: book.coverUrl,
          url: book.link,
          // Apple Books shelf results use this field for a genre label.
          publisher: params.provider === "yes24" && book.publisher
            ? { "@type": "Organization", name: book.publisher }
            : undefined,
        },
      })),
    },
  };
}

/** Escape HTML delimiters so CMS text cannot terminate the JSON-LD script. */
export function serializeJsonLd(data: Record<string, unknown>) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
