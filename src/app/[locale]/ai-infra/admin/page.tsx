import Image from "next/image";
import Link from "next/link";
import { Dashboard } from "./dashboard";
export const metadata = {
  title: "AI Infra 관리",
  referrer: "no-referrer",
  robots: { index: false, follow: false, nocache: true },
};

export default function Page() {
  return (
    <main
      lang="ko"
      className="min-h-screen px-4 py-6 text-ink sm:px-10 sm:py-10"
    >
      <div className="mx-auto max-w-4xl">
        <Link
          href="/ko"
          className="inline-flex items-center gap-2 text-sm font-semibold"
        >
          <Image
            src="/icon.png"
            alt=""
            width={28}
            height={28}
            className="rounded-lg"
          />
          POKIT
        </Link>
        <h1 className="mt-12 mb-3 text-[clamp(1.4rem,3vw,2rem)] font-semibold tracking-[-0.04em]">
          기획서 생성 현황 및 검토 의견
        </h1>
        <p className="mb-10 text-sm text-muted">
          최근 활동 500건을 기준으로 집계합니다. 생성 횟수에는 웹에서 기획서
          작성이 완료된 건만 포함됩니다.
        </p>
        <Dashboard />
      </div>
    </main>
  );
}
