import type { Metadata } from "next";
import { Analytics } from "../ai-infra/admin/analytics/analytics";

export const metadata: Metadata = {
  title: "POKIT × POKIT Story · 통합 대시보드",
  description:
    "일별 방문 추세와 검색 유입 경로, 국가별 분포를 D3.js로 탐색하고 AI 일일 브리핑을 확인하세요.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default function DashboardPage() {
  return (
    <main lang="ko" className="min-h-screen bg-library-paper text-ink">
      <Analytics portfolio />
    </main>
  );
}
