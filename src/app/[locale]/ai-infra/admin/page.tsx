import Link from "next/link";
import { Dashboard } from "./dashboard";
export const metadata = {
  title: "AI Infra 관리",
  other: {},
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <main
      lang="ko"
      className="min-h-screen bg-slate-50 p-5 text-slate-900 sm:p-12"
    >
      <div className="mx-auto max-w-4xl">
        <Link href="/ko/ai-infra" className="text-sm font-semibold text-violet-700">
          ← POKIT AI Infra
        </Link>
        <h1 className="mt-5 mb-2 text-3xl font-bold">사용 현황과 의견</h1>
        <p className="mb-8 text-sm text-slate-600">
          최근 활동 500건 기준입니다. 작성 횟수는 웹에서 생성에 성공한 건만
          셉니다.
        </p>
        <Dashboard />
      </div>
    </main>
  );
}
