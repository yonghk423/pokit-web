import { loadMessages } from "./server";
import type { Locale } from "@/i18n/config";
import type sourceMessages from "@/i18n/messages/ko/new-arrivals.json";

export type NewArrivalsMessages = Record<keyof typeof sourceMessages, string>;

export function getNewArrivalsMessages(locale: Locale): Promise<NewArrivalsMessages> {
  return loadMessages(locale, "new-arrivals");
}
