import { existsSync } from "node:fs";
import type { NextConfig } from "next";

if (process.env.VERCEL && !process.env.NEXT_PUBLIC_SANITY_PROJECT_ID) {
  console.warn(
    "[pokit-web] NEXT_PUBLIC_SANITY_PROJECT_ID is missing on Vercel. " +
      "Sanity articles and cover images will not load until it is set and redeployed.",
  );
}

// Never include a stale local catalog in a deployment.
const localCatalog = existsSync("public/storybook");
if (process.env.NODE_ENV === "production" && localCatalog) {
  throw new Error("Move public/storybook outside public/ before building the site.");
}

const nextConfig: NextConfig = {
  // next-i18next/server imports next/root-params even when we pass lng explicitly.
  experimental: { rootParams: true },
  allowedDevOrigins: ["172.29.75.150"],
  // Hide the floating Next.js "N" badge in local development.
  devIndicators: false,
  turbopack: {
    root: process.cwd(),
  },
  async headers() {
    return [{
      source: "/storybook/:path*",
      headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
    }];
  },
  async redirects() {
    return [
      {
        source: "/:locale(ko|en|ja|zh-TW)/ai/admin",
        destination: "/:locale/ai-infra/admin",
        permanent: true,
      },
      { source: "/ai/admin", destination: "/ko/ai-infra/admin", permanent: true },
      { source: "/ai-infra/admin", destination: "/ko/ai-infra/admin", permanent: true },
      { source: "/:locale(ko|en|ja|zh-TW)/web", destination: "/:locale/yourday-web", permanent: true },
      { source: "/web", destination: "/yourday-web", permanent: true },
      {
        source: "/:locale(ko|en|ja|zh-TW)/app/yourday-story/:path*",
        destination: "/:locale/app/daylight-story/:path*",
        permanent: true,
      },
      {
        source: "/app/yourday-story/:path*",
        destination: "/app/daylight-story/:path*",
        permanent: true,
      },
      // Stable destination for the pre-localization privacy URL.
      { source: "/privacy", destination: "/en/privacy", permanent: true },
    ];
  },
  images: {
    // Vercel's Image Optimization endpoint is currently returning 402 for this
    // project. Sanity URLs are pre-sized by coverImageUrl, so serve image URLs
    // directly until the optimizer billing issue is resolved.
    unoptimized: true,
    /** Include retina widths so phone frames stay sharp on mobile DPR. */
    imageSizes: [96, 128, 256, 384, 640, 750, 828],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.sanity.io",
      },
    ],
  },
};

export default nextConfig;
