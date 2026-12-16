import { loadMessages } from "./server";
import type { Locale } from "@/i18n/config";
import type sourceMessages from "@/i18n/messages/ko/home-section-content.json";

export type HomeSectionContentMessages = Record<keyof typeof sourceMessages, string>;

export function getHomeSectionContentMessages(locale: Locale): Promise<HomeSectionContentMessages> {
  return loadMessages(locale, "home-section-content");
}
