import { loadMessages } from "./server";
import type { Locale } from "@/i18n/config";
import type sourceMessages from "@/i18n/messages/ko/app-page.json";

export type AppPageMessages = Record<keyof typeof sourceMessages, string>;

export function getAppPageMessages(locale: Locale): Promise<AppPageMessages> {
  return loadMessages(locale, "app-page");
}
