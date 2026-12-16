import { loadMessages } from "./server";
import type { Locale } from "@/i18n/config";
import type sourceMessages from "@/i18n/messages/ko/home.json";

export type HomeMessages = Record<keyof typeof sourceMessages, string>;

export function getHomeMessages(locale: Locale): Promise<HomeMessages> {
  return loadMessages(locale, "home");
}
