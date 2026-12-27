"use client";

import Image from "next/image";
import brandIcon from "@/assets/library-ui/icon-96.webp";
import daylightIcon from "@/assets/library-ui/daylight-reading-cat-112.webp";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { DaylightLinks } from "@/components/daylight-links";
import { LanguageSwitcher, type LanguageLabels } from "@/components/language-switcher";
import { SupportEmailLink } from "@/components/support-email-link";
import { siteName } from "@/config/site";
import { isLocale, locales, type Locale } from "@/i18n/config";
import { isPokitAppContext } from "@/lib/pokit-bridge";
import { yourdayFont } from "@/lib/yourday-font";
import { switchLocalePath, withLocale } from "@/lib/locale-path";
import { cn, monoContainer } from "@/lib/cn";

type Props = {
  initialInApp: boolean;
  locale: Locale;
  tagline: string;
  homeAria: string;
  app: string;
  library: string;
  libraryAppLabel: string;
  contact: string;
  languageLabels: LanguageLabels;
};

function pathMatches(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

const libraryLanguageKey = "daylight.library.locale";

// A shared-language host owns the URL so the picker, section and initial
// search are rebuilt together. Older hosts still navigate inside the WebView.
function sendLibraryLanguage(locale: Locale, restore = false) {
  const mode = new URLSearchParams(window.location.search).get("reading_locale");
  const bridge = window.ReactNativeWebView;
  if (!bridge?.postMessage || (mode !== "shared" && mode !== "initial")) return false;
  if (restore && mode !== "initial") return false;
  try {
    bridge.postMessage(JSON.stringify({ type: "daylight.library.language.v1", locale, restore }));
    return true;
  } catch {
    return false;
  }
}

// The cached library HTML has no request headers. Apply the same hints as
// isPokitAppContext before the browser paints the header or the promotions.
// Client navigation uses PokitAppDocumentFlag. Keep this script in the static
// HTML so React doesn't try to mount an executable script during navigation.
const libraryAppFlagHtml = { __html: `<script>
  if (new URLSearchParams(location.search).get("pokit_app") === "1" ||
      /POKIT/i.test(navigator.userAgent) || window.POKIT_APP === true ||
      window.ReactNativeWebView?.postMessage || window.webkit?.messageHandlers?.pokit?.postMessage) {
    document.documentElement.dataset.pokitApp = "1";
    // Only legacy hosts need a redirect. A saved Library choice must never
    // override a newer language received from Village.
    try {
      const url = new URL(location.href);
      const mode = url.searchParams.get("reading_locale");
      const saved = mode === "shared" || mode === "initial" ? null : localStorage.getItem("${libraryLanguageKey}");
      const parts = url.pathname.split("/");
      if (${JSON.stringify(locales)}.includes(saved) && saved !== parts[1]) {
        parts[1] = saved;
        url.pathname = parts.join("/");
        location.replace(url.href);
      }
    } catch {
      // Storage is optional in a WebView.
    }
  }
</script>` };

export function SiteHeaderNav({
  initialInApp,
  locale,
  tagline,
  homeAria,
  library,
  libraryAppLabel,
  contact,
  languageLabels,
}: Props) {
  const pathname = usePathname();
  const headerRef = useRef<HTMLElement>(null);
  const [inApp, setInApp] = useState(initialInApp);
  const appHref = withLocale(locale, "/app");
  const homeHref = withLocale(locale, "/");
  const libraryHref = withLocale(locale, "/app/library");
  const libraryActive = pathMatches(pathname, libraryHref);
  const appActive = pathMatches(pathname, appHref) && !libraryActive;
  const hideLibraryNav = libraryActive && inApp;
  const brandName = siteName();

  useEffect(() => {
    if (!libraryActive || new URLSearchParams(window.location.search).get("reading_locale") !== "initial") return;
    // Migrate the old WebView-only preference once, if Village had no choice.
    try {
      const saved = localStorage.getItem(libraryLanguageKey);
      if (saved && isLocale(saved)) sendLibraryLanguage(saved, true);
    } catch {
      // Private browsing may disable storage.
    }
  }, [libraryActive]);

  function changeLibraryLanguage(next: Locale) {
    if (next === locale || sendLibraryLanguage(next)) return;
    try {
      localStorage.setItem(libraryLanguageKey, next);
    } catch {
      // Still switch languages for this visit.
    }
    const url = new URL(window.location.href);
    url.pathname = switchLocalePath(url.pathname, next);
    window.location.replace(url.href);
  }

  useEffect(() => {
    setInApp(initialInApp || isPokitAppContext());
  }, [initialInApp]);

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;

    const syncHeight = () => {
      document.documentElement.style.setProperty(
        "--site-header-height",
        `${header.offsetHeight}px`,
      );
    };

    syncHeight();
    const observer = new ResizeObserver(syncHeight);
    observer.observe(header);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty("--site-header-height");
    };
  }, []);

  return (
    <header
      ref={headerRef}
      className={cn(
        "sticky top-0 z-40 border-b border-ink/8 bg-[color-mix(in_srgb,var(--color-paper)_88%,transparent)] backdrop-blur-md",
        libraryActive && locale === "ko" && [
          yourdayFont.variable,
          "font-sans [--font-sans:var(--font-yourday),system-ui,sans-serif]",
        ],
      )}
    >
      {libraryActive && <span hidden dangerouslySetInnerHTML={libraryAppFlagHtml} />}
      <div className={cn(monoContainer, "flex flex-nowrap items-center justify-between gap-3 py-3 max-[760px]:gap-2 max-[760px]:py-2")}>
        <div className="flex min-w-0 items-center gap-2 max-[760px]:gap-1.5">
          {libraryActive && (
            <span className={inApp ? "contents" : "hidden [[data-pokit-app='1']_&]:contents"}>
              <Image unoptimized src={daylightIcon.src} alt="" width={28} height={28} className="size-7 shrink-0 rounded-md" />
              <span className="text-base font-bold tracking-tight text-ink">Daylight {libraryAppLabel}</span>
            </span>
          )}
          {inApp ? null : (
            <Link
              data-hide-in-pokit-app={libraryActive || undefined}
              href={homeHref}
              className="flex shrink-0 items-center gap-2.5 no-underline max-[760px]:gap-2"
              aria-label={homeAria}
            >
              <Image
                src={brandIcon.src}
                alt=""
                width={32}
                height={32}
                loading="eager"
                className="size-8 rounded-lg object-cover max-[760px]:size-7"
              />
              <span className="font-sans text-[1.15rem] font-extrabold tracking-[-0.04em] max-[760px]:text-[0.98rem] max-[460px]:hidden">
                {brandName}
              </span>
            </Link>
          )}
          {hideLibraryNav || inApp ? null : appActive ? (
            <p className="m-0 flex min-w-0 items-center gap-2 font-sans text-[0.72rem] text-muted max-[760px]:hidden">
              <span aria-hidden="true" className="text-ink/25">
                /
              </span>
              <span className="truncate font-medium text-ink/70">Daylight</span>
            </p>
          ) : (
            <p data-hide-in-pokit-app={libraryActive || undefined} className="m-0 hidden truncate font-sans text-[0.72rem] text-muted nav:block">
              {tagline}
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-nowrap items-center gap-1.5 max-[760px]:gap-1">
          {!hideLibraryNav && (
            <div className="contents" data-hide-in-pokit-app={libraryActive || undefined}>
              <DaylightLinks
                locale={locale}
                active={libraryActive ? "library" : appActive ? "app" : undefined}
                library={library}
                showVillage={!inApp}
              />
              <SupportEmailLink className="hidden rounded-full px-3 py-1.5 font-sans text-[0.78rem] font-medium text-muted no-underline hover:text-ink md:inline-flex">
                {contact}
              </SupportEmailLink>
            </div>
          )}
          <LanguageSwitcher
            locale={locale}
            labels={languageLabels}
            onLocaleChange={hideLibraryNav ? changeLibraryLanguage : undefined}
            className="max-nav:hidden"
          />
          <LanguageSwitcher
            locale={locale}
            labels={languageLabels}
            onLocaleChange={hideLibraryNav ? changeLibraryLanguage : undefined}
            dropdown
            className="nav:hidden"
          />
        </div>
      </div>
    </header>
  );
}
