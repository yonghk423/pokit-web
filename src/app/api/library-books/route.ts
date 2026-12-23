import { NextResponse } from "next/server";

import { isLocale, type Locale } from "@/i18n/config";
import { availableAppleEbooks, fetchAppleBooksChart, lookupAppleBookDetail, searchAppleBooks } from "@/lib/apple-books";

export const dynamic = "force-dynamic";

function visitorCountry(headers: Headers) {
  // With Cloudflare in front, Vercel may see the proxy's country instead.
  const code = headers.get("cf-ipcountry") ??
    (headers.has("cf-ray") ? null : headers.get("x-vercel-ip-country"));
  if (!code || !/^[a-z]{2}$/i.test(code) || code.toUpperCase() === "XX") return null;
  return code.toLowerCase();
}

function validItemId(value: string) {
  return /^[1-9]\d{0,15}$/.test(value) && Number.isSafeInteger(Number(value));
}

async function availability(request: Request, query: string, app: boolean) {
  // Never put a visitor-specific response in the shared book detail cache.
  const headers = { "Cache-Control": "private, no-store" };
  const values = app ? query.split(",") : [query];
  if (values.length > 20 || !values.every(validItemId)) {
    return NextResponse.json({ error: "invalid_request" }, { status: 400, headers });
  }
  const ids = [...new Set(values.map(Number))];
  const country = visitorCountry(request.headers);
  try {
    // The current Village WebView can only open these three Apple storefronts.
    const available = country && (!app || /^(us|jp|tw)$/.test(country))
      ? await availableAppleEbooks(ids, country) : [];
    if (app) {
      return NextResponse.json({ items: available.map(itemId => ({ itemId, country })) }, { headers });
    }
    return NextResponse.json({ itemId: ids[0], country: available.length ? country : null }, { headers });
  } catch {
    return NextResponse.json({ error: "provider_error" }, { status: 502, headers });
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const rawLocale = url.searchParams.get("locale") ?? "en";
  const locale: Locale = isLocale(rawLocale) ? rawLocale : "en";
  const query = url.searchParams.get("query")?.trim() ?? "";
  const page = Number(url.searchParams.get("page") ?? "1");
  const genreId = url.searchParams.get("genre") ?? undefined;

  const operation = url.searchParams.get("operation");
  if (operation === "availability" || operation === "app-availability") {
    return availability(request, query, operation === "app-availability");
  }
  if (operation === "detail") {
    const id = Number(query);
    const country = url.searchParams.get("country") ?? "";
    if (!validItemId(query) || !/^(us|jp|tw)$/.test(country)) {
      return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    }
    try {
      const book = await lookupAppleBookDetail(id, country);
      return NextResponse.json({ items: book ? [book] : [] }, {
        headers: { "Cache-Control": "public, max-age=300, s-maxage=3600" },
      });
    } catch {
      return NextResponse.json({ error: "provider_error" }, { status: 502 });
    }
  }

  if (operation === "chart") {
    if (locale === "ko" || (query !== "topfreeebooks" && query !== "toppaidebooks")) {
      return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    }
    try {
      const items = await fetchAppleBooksChart(locale, query);
      return NextResponse.json({ items }, { headers: { "Cache-Control": "public, s-maxage=300" } });
    } catch {
      return NextResponse.json({ error: "provider_error" }, { status: 502 });
    }
  }
  if (!query || query.length > 100) {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }
  if (genreId !== undefined && !/^\d{1,8}$/.test(genreId)) {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }
  if (!Number.isSafeInteger(page) || page < 1) {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }

  try {
    const result = await searchAppleBooks({ query, locale, page, genreId });
    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json({ error: "provider_error" }, { status: 502 });
  }
}
