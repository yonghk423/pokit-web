import { bootstrapChat } from "@/lib/library-chat-session";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import {
  defaultLocale,
  isLocale,
  LOCALE_COOKIE,
  type Locale,
} from "@/i18n/config";
import { articleRedirectPath } from "@/lib/article-redirects";
import { isValidArticleSlug } from "@/lib/article-path";
import { switchLocalePath } from "@/lib/locale-path";
import { POKIT_APP_HEADER } from "@/lib/pokit-app-header";

const PUBLIC_FILE = /\.[^/]+$/;

function detectLocale(request: NextRequest): Locale {
  const cookie = request.cookies.get(LOCALE_COOKIE)?.value;
  if (cookie && isLocale(cookie)) {
    return cookie;
  }

  const country = process.env.POKIT_CLOUD_RUN ? null : request.headers.get("x-vercel-ip-country");
  if (country === "KR") {
    return "ko";
  }
  if (country === "JP") {
    return "ja";
  }
  if (["TW", "HK", "MO"].includes(country ?? "")) return "zh-TW";

  const accept = request.headers.get("accept-language") ?? "";
  if (/\bko\b/i.test(accept)) {
    return "ko";
  }
  if (/\bja\b/i.test(accept)) {
    return "ja";
  }
  if (/\bzh-(TW|HK|MO|Hant)\b/i.test(accept)) return "zh-TW";

  return defaultLocale;
}

function prefixPath(locale: Locale, pathname: string) {
  if (pathname === "/") {
    return `/${locale}`;
  }
  return `/${locale}${pathname}`;
}

/** UA / query flags that the old beforeInteractive boot script handled. */
function isPokitAppRequest(request: NextRequest) {
  if (request.nextUrl.searchParams.get("pokit_app") === "1") {
    return true;
  }
  const ua = request.headers.get("user-agent") ?? "";
  return /POKIT/i.test(ua);
}

function withRequestHints(request: NextRequest, pathname: string) {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", pathname);
  if (isPokitAppRequest(request)) {
    requestHeaders.set(POKIT_APP_HEADER, "1");
  }
  return requestHeaders;
}

export function middleware(request: NextRequest) {
  // Standalone Next may resolve absolute locations against its internal bind address.
  function redirect(target: URL | NextRequest["nextUrl"], status = 307) {
    const url = new URL(target.toString());
    if (process.env.POKIT_CLOUD_RUN === "production") {
      url.protocol = "https:";
      url.host = "www.pokitstory.com";
      url.port = "";
    }
    return NextResponse.redirect(url, status);
  }
  const { pathname } = request.nextUrl;
  // Keep the bookmark independent of locale detection and retain admin layout hints.
  const analyticsPath = "/ko/ai-infra/admin/analytics";
  if (pathname === "/infra") {
    const destination = request.nextUrl.clone();
    destination.pathname = analyticsPath;
    return NextResponse.rewrite(destination, {
      request: { headers: withRequestHints(request, analyticsPath) },
    });
  }
  if (pathname === analyticsPath) {
    const destination = request.nextUrl.clone();
    destination.pathname = "/infra";
    return redirect(destination);
  }
  // Retired public tools and their legacy aliases must not enter locale routing.
  if (
    /^\/(?:(?:ko|en|ja|zh-TW)\/)?ai(?:-infra)?\/admin\/?$/.test(pathname) ||
    /^\/storybook(?:\/|$)/.test(pathname) ||
    /^\/(?:(?:ko|en|ja|zh-TW)\/)?ai(?:-infra)?(?:\/(?:design-system|marketplace|review)(?:\/.*)?)?\/?$/.test(pathname)
  ) {
    return new NextResponse(null, {
      status: 410,
      headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
    });
  }
  if (/^\/(ko|en|ja|zh-TW)\/app\/library\/notes$/.test(pathname)) {
    return redirect(new URL("/app/village", request.url));
  }
  if (pathname === "/app/village") {
    const response = NextResponse.next({ request: { headers: withRequestHints(request, pathname) } });
    response.headers.set("Content-Security-Policy", "frame-src 'none'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; script-src 'self' 'unsafe-inline'" + (process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""));
    // Only the static shell is shared. Next controls its deployment-specific cache.
    return response;
  }
  const chat = bootstrapChat(request);
  if (chat) return chat;

  // The web diary supports Traditional Chinese independently of the editorial site.
  if (/^\/(ko|en|ja|zh-TW)\/yourday-web\/?$/.test(pathname)) {
    const response = NextResponse.next({ request: { headers: withRequestHints(request, pathname) } });
    response.cookies.set("YOUR_DAY_WEB_LOCALE", pathname.split("/")[1], { path: "/", maxAge: 31536000, sameSite: "lax" });
    return response;
  }
  if (pathname === "/yourday-web" || pathname === "/yourday-web/") {
    const saved = request.cookies.get("YOUR_DAY_WEB_LOCALE")?.value;
    const language = request.headers.get("accept-language") ?? "";
    const webLocale = saved && ["ko", "en", "ja", "zh-TW"].includes(saved)
      ? saved : /zh-(TW|HK|Hant)/i.test(language) ? "zh-TW" : detectLocale(request);
    const destination = request.nextUrl.clone(); destination.pathname = `/${webLocale}/yourday-web`;
    return redirect(destination);
  }


  // next.config redirects exclude /_next URLs; recover only these retired assets here.
  if (
    pathname === "/_next/static/media/stationery-highlighter-yellow.0rj4p6.ohm_.8.png" ||
    pathname === "/_next/static/media/stationery-highlighter-yellow.0rj4p6.ohm_.8.png-3"
  ) {
    return redirect(new URL("/images/stationery-highlighter-yellow.png", request.url), 308);
  }

  if (
    pathname.startsWith("/studio") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    PUBLIC_FILE.test(pathname)
  ) {
    return NextResponse.next();
  }

  // Retire legacy article URLs to one stable canonical destination.
  // Keep this ahead of locale detection and the legacy ?locale= handler.
  const retiredArticlePath = articleRedirectPath(pathname);
  if (retiredArticlePath) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = retiredArticlePath;
    redirectUrl.searchParams.delete("locale");
    return redirect(redirectUrl, 308);
  }

  const localeParam = request.nextUrl.searchParams.get("locale");
  if (localeParam && isLocale(localeParam)) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.searchParams.delete("locale");
    redirectUrl.pathname = switchLocalePath(redirectUrl.pathname, localeParam);
    const response = redirect(redirectUrl);
    response.cookies.set(LOCALE_COOKIE, localeParam, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
    return response;
  }

  const firstSegment = pathname.split("/")[1];
  if (isLocale(firstSegment)) {
    const articleParam = request.nextUrl.searchParams.get("article");
    const isHome = pathname === `/${firstSegment}` || pathname === `/${firstSegment}/`;
    if (articleParam && isHome) {
      const slug = articleParam;
      if (isValidArticleSlug(slug)) {
        const redirectUrl = request.nextUrl.clone();
        redirectUrl.pathname = `/${firstSegment}/articles/${encodeURIComponent(slug)}`;
        redirectUrl.searchParams.delete("article");
        return redirect(redirectUrl, 308);
      }
    }

    const response = NextResponse.next({
      request: { headers: withRequestHints(request, pathname) },
    });
    const cookie = request.cookies.get(LOCALE_COOKIE)?.value;
    if (cookie !== firstSegment) {
      response.cookies.set(LOCALE_COOKIE, firstSegment, {
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
        sameSite: "lax",
      });
    }
    return response;
  }

  const locale = detectLocale(request);
  const redirectUrl = request.nextUrl.clone();
  const articleParam = request.nextUrl.searchParams.get("article");
  if (
    articleParam &&
    (pathname === "/" || pathname === "") &&
    isValidArticleSlug(articleParam)
  ) {
    redirectUrl.pathname = `/${locale}/articles/${encodeURIComponent(articleParam)}`;
    redirectUrl.searchParams.delete("article");
  } else {
    redirectUrl.pathname = prefixPath(locale, pathname);
  }

  const response = redirect(redirectUrl);
  if (!request.cookies.get(LOCALE_COOKIE)) {
    response.cookies.set(LOCALE_COOKIE, locale, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
  }
  return response;
}

export const config = {
  matcher: [
    "/storybook/:path*",
    "/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)",
    "/_next/static/media/stationery-highlighter-yellow.0rj4p6.ohm_.8.png",
    "/_next/static/media/stationery-highlighter-yellow.0rj4p6.ohm_.8.png-3",
  ],
};
