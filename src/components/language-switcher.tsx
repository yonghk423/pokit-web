"use client";

import { usePathname } from "next/navigation";
import { useId } from "react";

import { isLocale, locales, type Locale } from "@/i18n/config";
import { switchLocalePath } from "@/lib/locale-path";
import { cn } from "@/lib/cn";

export type LanguageLabels = { label: string } & Record<Locale, string>;

const compactLocaleLabels: Record<Locale, string> = {
  ko: "한국어",
  en: "EN",
  ja: "日本語",
  "zh-TW": "繁中",
};

type Props = {
  locale: Locale;
  labels: LanguageLabels;
  className?: string;
  dropdown?: boolean;
  onLocaleChange?: (locale: Locale) => void;
};

function LanguageIcon({ children }: { children: React.ReactNode }) {
  return (
    <>
      <svg
        aria-hidden="true"
        className="size-4"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      >
        <circle cx="12" cy="12" r="9" />
        <ellipse cx="12" cy="12" rx="4" ry="9" />
        <path d="M3 12h18" />
      </svg>
      {children}
      <svg
        aria-hidden="true"
        className="size-3"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      >
        <path
          d="m4 6 4 4 4-4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </>
  );
}

export function LanguageSwitcher({
  locale,
  labels,
  className,
  dropdown = false,
  onLocaleChange,
}: Props) {
  const pathname = usePathname();
  const menuId = useId();

  if (dropdown && onLocaleChange) {
    return (
      <div className={cn(
        "relative flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md text-sm font-semibold text-ink has-[:focus-visible]:outline-2",
        className,
      )}>
        <LanguageIcon>
          <span aria-hidden="true">{labels[locale]}</span>
        </LanguageIcon>
        <select
          aria-label={labels.label}
          value={locale}
          className="absolute inset-0 h-full w-full cursor-pointer text-base opacity-0"
          onChange={event => {
            const next = event.currentTarget.value;
            if (isLocale(next) && next !== locale) onLocaleChange(next);
          }}
        >
          {locales.map(value => (
            <option key={value} value={value} lang={value}>{labels[value]}</option>
          ))}
        </select>
      </div>
    );
  }

  function optionClass(value: Locale) {
    return cn(
      dropdown
        ? "flex w-full items-center justify-between rounded-lg px-3 py-2 hover:bg-ink/5 focus-visible:bg-ink/5"
        : "px-1 py-0.5",
      locale === value
        ? dropdown
          ? "font-semibold text-ink"
          : "rounded-full bg-white px-1.5 text-ink"
        : "text-muted hover:text-ink",
    );
  }

  const links = locales.map((value, index) => (
    <span key={value} className="inline-flex items-center gap-1">
      {!dropdown && index > 0 && (
        <span className="text-muted" aria-hidden="true">
          /
        </span>
      )}
      {onLocaleChange && !dropdown ? (
        <button
          type="button"
          lang={value}
          aria-pressed={locale === value}
          className={cn(optionClass(value), "cursor-pointer uppercase")}
          onClick={() => onLocaleChange(value)}
        >
          {labels[value]}
        </button>
      ) : (
        /* Reload across locales so preserved modal routes cannot restore the previous language. */
        <a
          href={switchLocalePath(pathname, value)}
          onClick={(event) => {
            if (!pathname.endsWith("/app/library")) return;
            event.currentTarget.href =
              switchLocalePath(pathname, value) +
              window.location.search +
              window.location.hash;
          }}
          aria-label={labels[value]}
          className={optionClass(value)}
          aria-current={locale === value ? "true" : undefined}
        >
          {dropdown ? (
            <>
              {labels[value]}
              {locale === value && <span aria-hidden="true">✓</span>}
            </>
          ) : (
            <>
              <span className="min-[761px]:hidden">
                {compactLocaleLabels[value]}
              </span>
              <span className="hidden min-[761px]:inline">{labels[value]}</span>
            </>
          )}
        </a>
      )}
    </span>
  ));

  if (dropdown) {
    return (
      <div className={cn("relative font-sans", className)}>
        <button
          type="button"
          popoverTarget={menuId}
          className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-1 text-sm font-semibold text-ink"
        >
          <LanguageIcon>
            <span className="sr-only">{labels.label} </span>
            <span className="max-[440px]:sr-only">{labels[locale]}</span>
          </LanguageIcon>
        </button>
        <div
          id={menuId}
          popover="auto"
          aria-label={labels.label}
          className="fixed inset-auto top-[var(--site-header-height,3.75rem)] right-[clamp(1rem,1.8vw,1.5rem)] m-0 w-40 rounded-xl border border-ink/10 bg-white p-1.5 text-sm text-ink shadow-lg open:grid"
        >
          {links}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-paper px-2.5 py-1 font-sans text-[0.72rem] font-semibold tracking-[0.06em] uppercase ring-1 ring-ink/8",
        className,
      )}
      aria-label={labels.label}
      role="group"
    >
      {links}
    </div>
  );
}
