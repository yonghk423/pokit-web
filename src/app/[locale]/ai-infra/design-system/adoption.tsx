import { Suspense } from "react";
import { SectionHeading } from "@/components/section-heading";
import { PillLink } from "@/components/pill-button";
import data from "@/design-system/adoption.json";
import { referenceFor, storyPath } from "@/design-system/reuse";
import { humanReviews, recentDesignReviews } from "@/lib/ai/design-reviews";
import { ReuseFinder } from "./reuse-finder";

function duration(seconds: number) {
  if (seconds < 60) return Math.round(seconds) + "초";
  if (seconds < 3600) return Math.floor(seconds / 60) + "분";
  return (
    Math.floor(seconds / 3600) +
    "시간 " +
    Math.floor((seconds % 3600) / 60) +
    "분"
  );
}

async function History() {
  const reviews = await recentDesignReviews().catch(() => null);
  if (!reviews)
    return (
      <p className="text-sm">
        GitHub 조회가 지연되고 있습니다. PR에서 최신 결과를 확인하세요.
      </p>
    );
  if (!reviews.length)
    return (
      <p className="text-sm">
        최신 커밋에 자동 리뷰가 게시되면 소요 시간과 발견 항목을 표시합니다.
      </p>
    );
  const rows = await Promise.all(
    reviews.slice(0, 3).map(async (review) => ({
      ...review,
      human: await humanReviews(review.number).catch(() => null),
    })),
  );
  return (
    <>
      {rows.map((r) => (
        <article key={r.number} className="border-t border-ink/15 py-3 text-sm">
          <div className="flex flex-wrap justify-between gap-2">
            <a
              className="font-bold text-green underline underline-offset-4"
              href={r.url}
              target="_blank"
              rel="noreferrer"
            >
              PR #{r.number} · {r.sha.slice(0, 7)} ↗
            </a>
            <span>첫 자동 리뷰 {duration(r.firstReviewSeconds)}</span>
          </div>
          <p className="mt-2">
            새 오류 {r.errors}건 · 후보 {r.warnings}건 · 새 재사용 {r.reused}곳
            · 해소 {r.resolved}건
          </p>
          <p className="mt-1 text-muted">
            사람이 제출한 리뷰 {r.human === null ? "조회 대기" : r.human + "건"}{" "}
            ·{" "}
            {r.mergeSeconds === null
              ? "미병합"
              : "병합까지 " + duration(r.mergeSeconds)}
          </p>
        </article>
      ))}
      <p className="text-xs leading-relaxed text-muted">
        공개 GitHub에서 최근 갱신된 PR 중 최대 3건을 표시합니다. 시간은 PR 생성
        시점부터 계산하며, 결과는 약 20분 간격으로 갱신됩니다.
      </p>
    </>
  );
}

export function Adoption() {
  const counts = Object.entries(data.counts).sort((a, b) => b[1] - a[1]);
  const total = data.controls + data.duplicates;
  const ratio = total ? Math.round((data.controls * 100) / total) : null;
  return (
    <section id="adoption" aria-label="개발 협업" className="scroll-mt-5">
      <SectionHeading kicker="Design operations" title="재사용과 코드 리뷰" />
      <div className="grid items-start gap-5 lg:grid-cols-[1.15fr_1fr]">
        <ReuseFinder />
        <div className="min-w-0 space-y-5">
          <div className="rounded-2xl bg-brand/30 p-5 sm:p-7">
            <h3 className="text-lg font-bold">공통 버튼·링크·검색창 사용률</h3>
            <div className="mt-3 flex flex-wrap items-baseline gap-3">
              <strong className="text-5xl font-semibold tracking-tight tabular-nums">
                {ratio === null ? "—" : ratio + "%"}
              </strong>
              <span className="text-sm">
                {total}곳 중 공통 구현 {data.controls}곳 · 중복 후보{" "}
                {data.duplicates}곳
              </span>
            </div>
            <div
              aria-hidden="true"
              className="my-4 h-2 overflow-hidden rounded-full bg-ink/15"
            >
              <div
                className="h-full bg-green"
                style={{ width: (ratio ?? 0) + "%" }}
              />
            </div>
            <p className="text-xs leading-relaxed text-muted">
              공통 구현과 모양이 비슷한 직접 구현을 함께 집계했습니다. 중복
              후보는 역할과 사용 맥락을 검토해야 합니다.
            </p>
            <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-ink/20 pt-4 text-sm">
              <div>
                <dt>등록 컴포넌트 전체</dt>
                <dd className="mt-1 font-bold">
                  {data.files}개 파일 · {data.instances}곳
                </dd>
              </div>
              <div>
                <dt>색상 직접 입력</dt>
                <dd className="mt-1 font-bold">{data.colors}곳</dd>
              </div>
            </dl>
            <details className="mt-4 text-sm">
              <summary className="font-semibold">
                컴포넌트별 사용 위치 수
              </summary>
              <ul className="mt-2">
                {counts.map(([name, count]) => (
                  <li key={name} className="flex justify-between gap-2 py-1">
                    <a
                      className="underline underline-offset-2 wrap-anywhere"
                      href={storyPath(referenceFor(name).id)}
                    >
                      {name}
                    </a>
                    <span>{count}</span>
                  </li>
                ))}
              </ul>
            </details>
            <p className="mt-3 text-xs leading-relaxed text-muted">
              이 빌드의 src/app 및 src/components에서 정적으로 식별한 JSX와
              스타일 기준입니다. 반복 렌더링은 한 곳으로 계산합니다.
            </p>
          </div>
          <div className="rounded-2xl border border-ink/15 p-5 sm:p-7">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-lg font-bold">최근 PR 리뷰</h3>
              <PillLink
                href="https://github.com/yonghk423/pokit-web/pulls?q=is%3Apr"
                target="_blank"
                rel="noreferrer"
              >
                GitHub ↗
              </PillLink>
            </div>
            <Suspense
              fallback={
                <p className="text-sm">GitHub 검토 기록을 불러오는 중…</p>
              }
            >
              <History />
            </Suspense>
          </div>
        </div>
      </div>
    </section>
  );
}
