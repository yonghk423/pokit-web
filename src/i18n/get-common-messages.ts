import { loadMessages } from "./server";
import type { Locale } from "@/i18n/config";
import type sourceMessages from "@/i18n/messages/ko/common.json";

export type CommonMessages = Record<keyof typeof sourceMessages, string>;

export function getCommonMessages(locale: Locale): Promise<CommonMessages> {
  return loadMessages(locale, "common");
}
