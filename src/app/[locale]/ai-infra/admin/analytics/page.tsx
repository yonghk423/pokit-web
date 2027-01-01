import type { Metadata } from "next";
import { dateIn } from "@/lib/analytics/model";
import styles from "./analytics.module.css";
import { Analytics } from "./analytics";

export const metadata: Metadata = {
  title: { absolute: "AI Workflow · SEO & GEO Automation | POKIT Story" },
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};
export default function Page() {
  return (
    <main lang="ko" className={styles.desk}>
      <Analytics reportDate={dateIn("Asia/Seoul")} />
    </main>
  );
}
