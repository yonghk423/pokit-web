import { loadMessages } from "./server";
import type { Locale } from "@/i18n/config";
import type sourceMessages from "@/i18n/messages/ko/article.json";

export type ArticleMessages = Record<keyof typeof sourceMessages, string>;

export function getArticleMessages(locale: Locale): Promise<ArticleMessages> {
  return loadMessages(locale, "article");
}
