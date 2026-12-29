import { loadGrowth } from "@/lib/analytics/growth/feed";
export const dynamic = "force-dynamic";
export async function GET() {
  return Response.json(await loadGrowth(), {
    headers: {
      "Cache-Control": "public, s-maxage=900, stale-while-revalidate=600",
    },
  });
}
