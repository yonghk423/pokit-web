import { getSitemapEntries } from "@/lib/sitemap";
import { sitemapXmlResponse } from "@/lib/sitemap-xml";

export const dynamic = "force-dynamic";

export async function GET() {
  const response = sitemapXmlResponse(await getSitemapEntries({ fresh: true }));
  response.headers.set("Cache-Control", "public, max-age=0, s-maxage=60");
  return response;
}
