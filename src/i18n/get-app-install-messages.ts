import { loadMessages } from "./server";
import type { Locale } from "@/i18n/config";
import type sourceMessages from "@/i18n/messages/ko/app-install.json";

export type AppInstallMessages = Record<keyof typeof sourceMessages, string>;

export function getAppInstallMessages(locale: Locale): Promise<AppInstallMessages> {
  return loadMessages(locale, "app-install");
}
