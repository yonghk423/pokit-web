import { loadMessages } from "./server";
import type { Locale } from "@/i18n/config";
import type sourceMessages from "@/i18n/messages/ko/briefing.json";

export type BriefingMessages = Record<keyof typeof sourceMessages, string>;

export function getBriefingMessages(locale: Locale): Promise<BriefingMessages> {
  return loadMessages(locale, "briefing");
}
