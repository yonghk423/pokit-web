import { loadMessages } from "./server";
import type { Locale } from "@/i18n/config";
import type sourceMessages from "@/i18n/messages/ko/archive.json";

export type ArchiveMessages = Record<keyof typeof sourceMessages, string>;

export function getArchiveMessages(locale: Locale): Promise<ArchiveMessages> {
  return loadMessages(locale, "archive");
}
