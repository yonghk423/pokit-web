import { loadMessages } from "./server";
import type { Locale } from "@/i18n/config";
import type sourceMessages from "@/i18n/messages/ko/home-section-nav.json";

export type HomeSectionNavMessages = Record<keyof typeof sourceMessages, string>;

export function getHomeSectionNavMessages(locale: Locale): Promise<HomeSectionNavMessages> {
  return loadMessages(locale, "home-section-nav");
}
