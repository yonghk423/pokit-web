import { loadMessages } from "./server";
import type { Locale } from "@/i18n/config";
import type sourceMessages from "@/i18n/messages/ko/privacy.json";

export type PrivacyMessages = Record<keyof typeof sourceMessages, string>;

export function getPrivacyMessages(locale: Locale): Promise<PrivacyMessages> {
  return loadMessages(locale, "privacy");
}
