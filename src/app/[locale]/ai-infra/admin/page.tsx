import Image from "next/image";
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
      className="min-h-screen px-4 py-6 text-ink sm:px-10 sm:py-10"
    >
      <div className="mx-auto max-w-4xl">
        <Link
          href="/ko/ai-infra"
          className="inline-flex items-center gap-2 text-sm font-semibold"
        >
          <Image
            src="/icon.png"
            alt=""
            width={28}
            height={28}
            className="rounded-lg"
          />
          POKIT AI Infra
        </Link>
        <h1 className="mt-12 mb-3 text-[clamp(2rem,5vw,3.5rem)] font-medium tracking-[-0.05em]">
          사용 현황과 <em className="display-serif-italic">의견</em>
        </h1>
        <p className="mb-10 text-sm text-muted">
          최근 활동 500건 기준입니다. 작성 횟수는 웹에서 생성에 성공한 건만
          셉니다.
        </p>
        <Dashboard />
      </div>
    </main>
  );
}
