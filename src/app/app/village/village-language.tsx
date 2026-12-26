import { LanguageSwitcher } from "@/components/language-switcher";
import { isLocale, locales, type Locale } from "@/i18n/config";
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

  if (inline) {
    return (
      <LanguageSwitcher
        locale={locale}
        labels={{ label, ...names }}
        onLocaleChange={choose}
        className="pointer-events-auto bg-village-paper"
      />
    );
  }

  // Keep the current document and its in-progress recommendation in the WebView.
  return (
    <div className="village-language">
      <svg
        aria-hidden="true"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      >
        <circle cx="12" cy="12" r="9" />
        <ellipse cx="12" cy="12" rx="4" ry="9" />
        <path d="M3 12h18" />
      </svg>
      <svg
        aria-hidden="true"
        width="12"
        height="12"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      >
        <path d="m4 6 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <select
        aria-label={label}
        value={locale}
        onChange={(event) => choose(event.currentTarget.value)}
      >
        {locales.map((value) => (
          <option key={value} value={value} lang={value}>
            {names[value]}
          </option>
        ))}
      </select>
    </div>
  );
}
