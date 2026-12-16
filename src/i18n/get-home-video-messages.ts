import { loadMessages } from "./server";
import type { Locale } from "@/i18n/config";
import type sourceMessages from "@/i18n/messages/ko/home-video.json";

export type HomeVideoMessages = Record<keyof typeof sourceMessages, string>;

export function getHomeVideoMessages(locale: Locale): Promise<HomeVideoMessages> {
  return loadMessages(locale, "home-video");
}
