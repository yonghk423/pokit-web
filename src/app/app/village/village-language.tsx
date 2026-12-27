import { LanguageSwitcher } from "@/components/language-switcher";
import { isLocale, type Locale } from "@/i18n/config";
import type { Visit } from "./visit";
import { language } from "./copy";

const preference = "daylight.village.locale";
export const names: Record<Locale, string> = {
  ko: "한국어",
  en: "English",
  ja: "日本語",
  "zh-TW": "繁體中文",
};

export function initialLanguage(native: boolean, fallback: string) {
  if (!native) {
    try {
      const saved = localStorage.getItem(preference);
      if (saved && isLocale(saved)) return saved;
    } catch {
      // Storage may be unavailable in private browsing.
    }
  }
  return language(fallback);
}

export function VillageLanguage({
  locale,
  label,
  visit,
  inline,
  onChange,
}: {
  locale: Locale;
  label: string;
  visit: Pick<Visit, "has" | "post" | "app">;
  inline: boolean;
  onChange: (next: Locale) => void;
}) {
  function choose(next: string) {
    if (!isLocale(next) || next === locale) return;
    onChange(next);
    if (visit.app) {
      if (visit.has("language")) visit.post("language", { locale: next });
    } else {
      try {
        localStorage.setItem(preference, next);
      } catch {
        // The selection still applies to this page.
      }
    }
  }

  return (
    <LanguageSwitcher
      locale={locale}
      labels={{ label, ...names }}
      onLocaleChange={choose}
      dropdown={!inline}
      className={inline ? "pointer-events-auto bg-village-paper" : "village-language [&>span]:hidden"}
    />
  );
}
