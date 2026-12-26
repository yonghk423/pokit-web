"use client";

import { useState } from "react";
import { PillButton } from "@/components/pill-button";
import type { DesignReview } from "@/lib/ai/design-reviews";
import type { WorkspaceEvent } from "@/lib/ai/store";

export function DesignApproval({
  authorization,
  alerts,
}: {
  authorization: () => string;
  alerts: WorkspaceEvent[];
}) {
  const [reviews, setReviews] = useState<DesignReview[]>([]);
  const [busy, setBusy] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [notice, setNotice] = useState("");
  const [sent, setSent] = useState<string[]>([]);
  async function request(review?: DesignReview) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: authorization(),
        },
        body: JSON.stringify(
          review
            ? {
                action: "design-share",
                number: review.number,
                sha: review.sha,
                approved: true,
              }
            : { action: "design-list" },
        ),
      });
      const data = await response.json();
      if (!response.ok) {
        setNotice(data.error);
        return;
      }
      if (review) {
        setSent((ids) => [...ids, review.sha]);
        setNotice(
          "전송을 승인했습니다. 같은 커밋은 한 번만 등록됩니다. n8n이 대기열을 확인한 후 다시 로그인하면 상태를 볼 수 있어요.",
        );
      } else {
        setReviews(data.reviews);
        setEnabled(data.slack);
        setNotice(
          !data.slack
            ? "Slack 연결이 필요합니다."
            : data.reviews.length
              ? ""
              : "최신 커밋에 해당하는 자동 리뷰가 없습니다.",
        );
      }
    } catch {
      setNotice("연결을 확인한 후 다시 시도하세요.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      id="design-review"
      className="mt-6 space-y-3 border-t border-ink/15 pt-5"
    >
      <h2 className="text-xl font-bold">디자인 리뷰 공유</h2>
      <p className="text-sm text-muted">
        승인한 PR의 번호, 커밋, 검토 건수와 GitHub 링크만 기존 Slack 채널로
        보냅니다.
      </p>
      <PillButton disabled={busy} onClick={() => request()}>
        최신 리뷰 조회
      </PillButton>
      <p role="status" className="text-sm">
        {notice}
      </p>
      {reviews.map((r) => {
        const event = alerts.find(
          (e) =>
            e.review_target === "design-pr-" + r.number &&
            e.comment?.includes(r.sha.slice(0, 10)),
        );
        const state = event
          ? event.slack_due_at == null
            ? "전송 완료"
            : (event.slack_attempts ?? 0) >= 5
              ? "시도 5회 · 확인 필요"
              : "전송 대기"
          : sent.includes(r.sha)
            ? "승인됨"
            : null;
        return (
          <div
            key={r.number}
            className="flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 py-3 text-sm"
          >
            <div>
              <a
                className="font-bold underline"
                href={r.url}
                target="_blank"
                rel="noreferrer"
              >
                PR #{r.number} · {r.sha.slice(0, 10)} ↗
              </a>
              <p>
                새 오류 {r.errors}건 · 검토 후보 {r.warnings}건 · 새 재사용{" "}
                {r.reused}곳 · 해소 {r.resolved}건
              </p>
            </div>
            {state ? (
              <strong>{state}</strong>
            ) : (
              <PillButton
                disabled={busy || !enabled}
                onClick={() => request(r)}
              >
                Slack 전송 승인
              </PillButton>
            )}
          </div>
        );
      })}
    </section>
  );
}
