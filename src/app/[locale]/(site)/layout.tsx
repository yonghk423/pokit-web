import { NanaProvider } from "@/i18n/nana-provider";
import { SiteGuide } from "./(pages)/app/library/library-guide";
import { SiteFooter } from "@/components/site-footer";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

import { PokitAppDocumentFlag } from "@/components/pokit-app-chrome";
import { SiteHeader } from "@/components/site-header";
import { isLocale, type Locale } from "@/i18n/config";
import { getCommonMessages } from "@/i18n/get-common-messages";
import { POKIT_APP_HEADER } from "@/lib/pokit-app-header";

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export default async function SiteLayout({ children, params }: Props) {
  const { locale: rawLocale } = await params;

  if (!isLocale(rawLocale)) {
    notFound();
  }

  const locale: Locale = rawLocale;
  const messages = await getCommonMessages(locale);
  const requestHeaders = await headers();
  // The static library shares its HTML with the app's book picker and has no request hints.
  const showWebAds =
    process.env.POKIT_CLOUD_RUN === "production" &&
    requestHeaders.has("x-pathname") &&
    requestHeaders.get(POKIT_APP_HEADER) !== "1";

  return (
    <NanaProvider locale={locale}>
      {showWebAds && (
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-9215371460064939"
          crossOrigin="anonymous"
        />
      )}
      <PokitAppDocumentFlag />
      <SiteHeader locale={locale} messages={messages} />
      {children}
      <SiteFooter locale={locale} messages={messages} />
      <SiteGuide locale={locale} />
    </NanaProvider>
  );
}
