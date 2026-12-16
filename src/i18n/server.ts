import { createServerI18next } from "next-i18next/server";
import { isLocale, type Locale } from "./config";

// Flat Korean keys can contain periods and colons. Keep languages isolated so a
// newly requested namespace never preloads every other language on the server.
const servers = new Map<Locale, ReturnType<typeof createServerI18next>>();

export function translationsFor(locale: Locale) {
  if (!isLocale(locale)) throw new Error("Unsupported language");
  let server = servers.get(locale);
  if (!server) {
    server = createServerI18next({
      localeParamName: "locale",
      supportedLngs: [locale],
      fallbackLng: locale,
      defaultNS: "common",
      ns: [],
      i18nextOptions: {
        keySeparator: false,
        nsSeparator: false,
        load: "currentOnly",
        fallbackNS: false,
      },
      resourceLoader: async (language, namespace) => {
        if (language !== locale || !/^[a-z0-9-]+$/.test(namespace))
          throw new Error("Invalid catalog");
        return (await import(`./messages/${language}/${namespace}.json`))
          .default;
      },
    });
    servers.set(locale, server);
  }
  return server;
}

export async function loadMessages(locale: Locale, namespace: string) {
  const { i18n } = await translationsFor(locale).getT(namespace, {
    lng: locale,
  });
  if (!i18n.hasResourceBundle(locale, namespace))
    throw new Error(`Missing catalog: ${locale}/${namespace}`);
  return i18n.getResourceBundle(locale, namespace);
}
