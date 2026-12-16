import { loadMessages } from "./server";
import type { Locale } from "@/i18n/config";
import type sourceMessages from "@/i18n/messages/ko/app-download.json";

export type AppDownloadMessages = Record<keyof typeof sourceMessages, string>;

export function getAppDownloadMessages(locale: Locale): Promise<AppDownloadMessages> {
  return loadMessages(locale, "app-download");
}
