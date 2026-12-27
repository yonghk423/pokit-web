import { isLocale, locales } from "@/i18n/config";
import { getLibraryMessages } from "@/i18n/get-library-messages";
import {
  getInitialLibraryChart,
  getLibraryCategoryGroups,
  getLibraryShelves,
} from "@/lib/library-shelves";

// Only public catalogue data. Opening Village itself never downloads the shelves.
export const dynamic = "force-static";
export const dynamicParams = false;
export const revalidate = 300;

export function generateStaticParams() {
  return locales.map(locale => ({ locale }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return new Response(null, { status: 404 });
  const [messages, chart, shelves, groups] = await Promise.all([
    getLibraryMessages(locale),
    getInitialLibraryChart(locale),
    getLibraryShelves(locale),
    getLibraryCategoryGroups(locale),
  ]);
  return Response.json({ messages, chart, shelves, groups });
}
