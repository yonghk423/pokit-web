import { NanaProvider } from "@/i18n/nana-provider";
import { SiteGuide } from "./(pages)/app/library/library-guide";
import { SiteFooter } from "@/components/site-footer";
import { PokitUiReviewBridge } from "@/components/pokit-ui-review-bridge";
import { notFound } from "next/navigation";

import { PokitAppDocumentFlag } from "@/components/pokit-app-chrome";
import { SiteHeader } from "@/components/site-header";
import { isLocale, type Locale } from "@/i18n/config";
import { getCommonMessages } from "@/i18n/get-common-messages";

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

  return (
    <NanaProvider locale={locale}>
      <PokitAppDocumentFlag />
      <PokitUiReviewBridge />
      <SiteHeader locale={locale} messages={messages} />
      {children}
      <SiteFooter locale={locale} messages={messages} />
      <SiteGuide locale={locale} />
    </NanaProvider>
  );
}
