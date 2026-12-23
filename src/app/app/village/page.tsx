import Village from "./village";
import { bookPreviewLabels } from "@/app/[locale]/(site)/(pages)/app/library/book-preview-labels";
import { getLibraryMessages } from "@/i18n/get-library-messages";
import { locales } from "@/i18n/config";
import type { PreviewLabels } from "./book-store";
import { notFound } from "next/navigation";
export const metadata = {
  title: "Village",
  robots: { index: false, follow: false },
};
export default async function Page() {
  if (
    process.env.NODE_ENV !== "development" &&
    process.env.VERCEL_ENV !== "production"
  )
    notFound();
  // Language changes inside an open WebView must not reload the feed.
  const labels = await Promise.all(locales.map(async locale =>
    [locale, bookPreviewLabels(await getLibraryMessages(locale))] as const,
  ));
  return <Village previewLabels={Object.fromEntries(labels) as PreviewLabels} />;
}
