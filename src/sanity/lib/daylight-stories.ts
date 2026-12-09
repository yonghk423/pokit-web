import { defineQuery } from "next-sanity";

import { client } from "@/sanity/client";
import { isSanityConfigured } from "@/sanity/env";
import { sanityFetchOptions } from "@/sanity/lib/cache";
import { hasArticleBody, localizedString } from "@/sanity/lib/queries";
import type { Locale } from "@/i18n/config";

type DaylightStoryArticle = {
  slug: string;
  title: string;
  description: string;
  kicker?: string;
};

const publishedStoryFilter = `_type == "article" && appStory == true && length(slug.current) > 0 && defined(publishedAt)`;

const DAYLIGHT_STORIES_QUERY = defineQuery(`*[${publishedStoryFilter}] | order(publishedAt desc, slug.current asc){
  "slug": slug.current,
  "title": ${localizedString("title")},
  "description": ${localizedString("description")},
  "kicker": ${localizedString("kicker")}
}`);

export const DAYLIGHT_STORY_SITEMAP_QUERY = defineQuery(`*[${publishedStoryFilter}]{
  "slug": slug.current,
  publishedAt,
  _updatedAt,
  "hasEnglishTranslation": defined(titleEn) && length(titleEn) > 0 && ${hasArticleBody("bodyEn")},
  "hasJapaneseTranslation": defined(titleJa) && length(titleJa) > 0 && ${hasArticleBody("bodyJa")},
  "hasTraditionalChineseTranslation": defined(titleZhTW) && length(titleZhTW) > 0 && ${hasArticleBody("bodyZhTW")}
}`);

export async function getDaylightStoryArticles(locale: Locale) {
  if (!isSanityConfigured() || !client) return [];

  return client.fetch<DaylightStoryArticle[]>(
    DAYLIGHT_STORIES_QUERY,
    { locale },
    sanityFetchOptions,
  );
}
