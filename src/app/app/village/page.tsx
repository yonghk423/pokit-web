import Village from "./village";
import { providerLogos } from "./provider-logos";
import { bookPreviewLabels } from "@/app/[locale]/(site)/(pages)/app/library/book-preview-labels";
import { getLibraryMessages } from "@/i18n/get-library-messages";
import { translate } from "./copy";
import { locales } from "@/i18n/config";
import type { PreviewLabels } from "./book-preview";
import { notFound } from "next/navigation";
export const metadata = {
  title: "Village",
  robots: { index: false, follow: false },
};
export default async function Page() {
  if (
    process.env.NODE_ENV !== "development" &&
    (process.env.POKIT_CLOUD_RUN ?? process.env.VERCEL_ENV) !== "production"
  )
    notFound();
  // Language changes inside an open WebView must not reload the feed.
  const labels = await Promise.all(locales.map(async locale => {
    const preview = bookPreviewLabels(await getLibraryMessages(locale));
    const source = translate(locale)("bookSource");
    preview.providers.yes24.attribution = source + " · YES24";
    preview.providers["apple-books"].attribution = source + " · Apple Books";
    return [locale, preview] as const;
  }));
  return <Village providerLogos={providerLogos} previewLabels={Object.fromEntries(labels) as PreviewLabels} />;
}
