import { loadMessages } from "./server";
import type { Locale } from "@/i18n/config";
import type sourceMessages from "@/i18n/messages/ko/support.json";

export type SupportMessages = Record<keyof typeof sourceMessages, string>;

export function getSupportMessages(locale: Locale): Promise<SupportMessages> {
  return loadMessages(locale, "support");
}
