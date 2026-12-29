import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  archiveReviewSchema,
  archiveReviewTargets,
} from "@/lib/ai/archive-review";
import { Comparison } from "./comparison";
import { proposalFor } from "@/design-system/impact";

export const metadata: Metadata = {
  title: "Web Brief · 매거진 검색 비교",
  description:
    "POKIT 운영 화면과 Storybook의 검색 조건, 접근성, 레이아웃을 같은 너비에서 비교합니다.",
};

export default async function ReviewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NEXT_PUBLIC_LOCAL_STORYBOOK !== "1") notFound();
  const { scenario, width, token, hex } = await searchParams;
  const proposal = proposalFor(token, hex);
  const input = archiveReviewSchema.safeParse({
    scenario: scenario ?? "filtered_search",
    viewportWidth: typeof width === "string" ? Number(width) : 390,
  });
  if (
    !input.success ||
    ((token !== undefined || hex !== undefined) && !proposal)
  ) {
    return (
      <main lang="ko" className="mx-auto max-w-xl px-6 py-20">
        <h1 className="text-2xl font-semibold">
          검토 링크의 조건을 확인해 주세요.
        </h1>
        <p className="my-4">
          화면 너비는 320px부터 1920px까지 지원합니다. 색상 변경안은 디자인
          시스템에서 다시 선택할 수 있습니다.
        </p>
        <Link className="underline" href="/ko/ai-infra/review">
          기본 조건으로 비교하기
        </Link>
      </main>
    );
  }
  const targets = archiveReviewTargets(input.data, proposal);
  return (
    <Comparison
      key={targets.comparisonPath}
      {...input.data}
      targets={targets}
    />
  );
}
