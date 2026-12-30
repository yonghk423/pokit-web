import type { Metadata } from "next";
import { Analytics } from "./analytics";

export const metadata: Metadata = {
  title: { absolute: "AI Workflow · SEO & GEO Automation | POKIT Story" },
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};
export default function Page() {
  return (
    <main lang="ko" className="min-h-screen bg-library-paper text-ink">
      <Analytics />
    </main>
  );
}
