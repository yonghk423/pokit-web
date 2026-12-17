"use client";

import Image from "next/image";
import brandIcon from "@/assets/library-ui/icon-96.webp";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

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
      <div className={cn(monoContainer, "flex flex-nowrap items-center justify-between gap-3 py-3 max-[760px]:gap-2 max-[760px]:py-2")}>
        <div className="flex min-w-0 items-center gap-2 max-[760px]:gap-1.5">
          {hideLibraryNav && (
            <>
              <Image unoptimized loading="eager" src="/daylight/promotion/daylight-calendar-pink-112.webp" alt="" width={28} height={28} className="size-7 shrink-0 rounded-md" />
              <span className="text-base font-bold tracking-tight text-ink">Daylight</span>
            </>
          )}
          {inApp ? null : (
            <Link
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
              <span className="font-sans text-[1.15rem] font-extrabold tracking-[-0.04em] max-[760px]:text-[0.98rem] max-[380px]:hidden">
                {brandName}
              </span>
            </Link>
          )}
          {hideLibraryNav || inApp ? null : appActive ? (
            <p className="m-0 flex min-w-0 items-center gap-2 font-sans text-[0.72rem] text-muted">
              <span aria-hidden="true" className="text-ink/25">
                /
              </span>
              <span className="truncate font-medium text-ink/70">Daylight</span>
            </p>
          ) : (
            <p className="m-0 hidden truncate font-sans text-[0.72rem] text-muted nav:block">
              {tagline}
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-nowrap items-center gap-1.5 max-[760px]:gap-1">
          {!hideLibraryNav ? (
            <>
              <Link
                href={appHref}
                className={cn(
                  "header-app-cta rounded-full px-3.5 py-1.5 font-sans text-[0.78rem] font-semibold no-underline max-[760px]:px-2.5 max-[760px]:py-1.5 max-[760px]:text-[0.7rem]",
                  appActive
                    ? "border border-[#e5b4c0] bg-[#fae8ec] text-ink shadow-[0_2px_8px_rgba(157,63,87,0.14)]"
                    : "border border-ink/15 bg-white/80 text-ink hover:border-ink/30 hover:bg-white",
                  (appActive || libraryActive) && "max-[760px]:hidden",
                )}
                aria-current={appActive ? "page" : undefined}
              >
                Daylight
              </Link>
              <span aria-hidden="true" className="px-0.5 font-sans text-sm text-ink/35 max-[760px]:hidden">·</span>
              <Link
                href={libraryHref}
                className={cn(
                  "header-app-cta rounded-full px-3.5 py-1.5 font-sans text-[0.78rem] font-semibold no-underline max-[760px]:px-2.5 max-[760px]:py-1.5 max-[760px]:text-[0.7rem]",
                  libraryActive
                    ? "border border-[#e5b4c0] bg-[#fae8ec] text-ink shadow-[0_2px_8px_rgba(157,63,87,0.14)] max-[760px]:hidden"
                    : "border border-ink/15 bg-white/80 text-ink hover:border-ink/30 hover:bg-white",
                )}
                aria-current={libraryActive ? "page" : undefined}
              >
                {library}
              </Link>
            </>
          ) : null}
          {!hideLibraryNav && (
            <SupportEmailLink className="hidden rounded-full px-3 py-1.5 font-sans text-[0.78rem] font-medium text-muted no-underline hover:text-ink md:inline-flex">
              {contact}
            </SupportEmailLink>
          )}
          {!hideLibraryNav && (
            <LanguageSwitcher locale={locale} labels={languageLabels} className="max-archive:hidden" />
          )}
          <LanguageSwitcher locale={locale} labels={languageLabels} dropdown className={hideLibraryNav ? undefined : "archive:hidden"} />
        </div>
      </div>
    </header>
  );
}
