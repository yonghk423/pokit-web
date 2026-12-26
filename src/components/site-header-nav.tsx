"use client";

import Image from "next/image";
import brandIcon from "@/assets/library-ui/icon-96.webp";
import daylightIcon from "@/assets/library-ui/daylight-reading-puppy-112.webp";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { DaylightLinks } from "@/components/daylight-links";
import { LanguageSwitcher, type LanguageLabels } from "@/components/language-switcher";
import { SupportEmailLink } from "@/components/support-email-link";
import { siteName } from "@/config/site";
import type { Locale } from "@/i18n/config";
import { isPokitAppContext } from "@/lib/pokit-bridge";
import { withLocale } from "@/lib/locale-path";
import { cn, monoContainer } from "@/lib/cn";

type Props = {
  initialInApp: boolean;
  locale: Locale;
  tagline: string;
  homeAria: string;
  app: string;
  library: string;
  contact: string;
  languageLabels: LanguageLabels;
};

function pathMatches(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

// The cached library HTML has no request headers. Apply the same hints as
// isPokitAppContext before the browser paints the header or the promotions.
// Only the HTML parser runs this static bootstrap. Client navigations use
// the app context check below and must not mount a React script element.
const libraryAppFlagHtml = { __html: `<script>
  if (new URLSearchParams(location.search).get("pokit_app") === "1" ||
      /POKIT/i.test(navigator.userAgent) || window.POKIT_APP === true ||
      window.ReactNativeWebView?.postMessage || window.webkit?.messageHandlers?.pokit?.postMessage) {
    document.documentElement.dataset.pokitApp = "1";
  }
</script>` };

export function SiteHeaderNav({
  initialInApp,
  locale,
  tagline,
  homeAria,
  library,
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
        "sticky top-0 z-40",
        hideLibraryNav
          ? "bg-white"
          : "border-b border-ink/8 bg-[color-mix(in_srgb,var(--color-paper)_88%,transparent)] backdrop-blur-md",
      )}
    >
      {libraryActive && <span hidden dangerouslySetInnerHTML={libraryAppFlagHtml} />}
      <div className={cn(monoContainer, "flex flex-nowrap items-center justify-between gap-3 py-3 max-[760px]:gap-2 max-[760px]:py-2")}>
        <div className="flex min-w-0 items-center gap-2 max-[760px]:gap-1.5">
          {libraryActive && (
            <span className="hidden [[data-pokit-app='1']_&]:contents">
              <Image unoptimized src={daylightIcon.src} alt="" width={28} height={28} className="size-7 shrink-0 rounded-md" />
              <span className="text-base font-bold tracking-tight text-ink">Daylight</span>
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
              <LanguageSwitcher locale={locale} labels={languageLabels} className="max-nav:hidden" />
            </div>
          )}
          <LanguageSwitcher locale={locale} labels={languageLabels} dropdown
            className={libraryActive ? "nav:hidden [[data-pokit-app='1']_&]:block" : "nav:hidden"} />
        </div>
      </div>
    </header>
  );
}
