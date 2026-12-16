import { loadMessages } from "./server";
import type { Locale } from "@/i18n/config";
import type sourceMessages from "@/i18n/messages/ko/library.json";

export type LibraryMessages = Record<keyof typeof sourceMessages, string>;

export function getLibraryMessages(locale: Locale): Promise<LibraryMessages> {
  return loadMessages(locale, "library");
}
