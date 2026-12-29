"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AdminAction } from "@/lib/ai/admin";
import type { WorkspaceEvent } from "@/lib/ai/store";
import { statuses, reviewName } from "@/lib/ai/reviews";
import { modes, roles } from "@/lib/ai/brief";
import manifest from "../../../../../plugins/web-brief/.codex-plugin/plugin.json";
import { DesignApproval } from "./design-approval";
import { PillButton, PillLink } from "@/components/pill-button";

const { version } = manifest;

export function Dashboard() {
  const [target, setTarget] = useState("");
  const [status, setStatus] = useState("");
  const [events, setEvents] = useState<WorkspaceEvent[] | null>(null);
  const [error, setError] = useState("");
  const [downloads, setDownloads] = useState("조회 전");
  const [loading, setLoading] = useState(true);
  const controller = useRef<AbortController | null>(null);

  const clear = useCallback(() => {
    controller.current?.abort();
    setEvents(null);
    setTarget("");
    setStatus("");
    setDownloads("조회 전");
    setError("");
    setLoading(false);
  }, []);

  const request = useCallback(
    async (data: AdminAction) => {
      const response = await fetch("/api/analytics/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        cache: "no-store",
        redirect: "error",
        signal: controller.current?.signal,
      });
      if (response.status === 401) clear();
      return response;
    },
    [clear],
  );

  const show = useCallback(async () => {
    controller.current?.abort();
    const ctrl = new AbortController();
    controller.current = ctrl;
    setError("");
    setLoading(true);
    try {
      const response = await request({ action: "stats" });
      const data = await response.json();
      if (ctrl.signal.aborted) return;
      if (response.ok) setEvents(data.events);
      else setError(data.error);
    } catch {
      if (!ctrl.signal.aborted) setError("관리 내역을 불러오지 못했어요.");
    } finally {
      if (!ctrl.signal.aborted) setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    const initial = window.setTimeout(show, 0);
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) void show();
    };
    window.addEventListener("pagehide", clear);
    window.addEventListener("pageshow", restore);
    return () => {
      window.clearTimeout(initial);
      controller.current?.abort();
      window.removeEventListener("pagehide", clear);
      window.removeEventListener("pageshow", restore);
    };
  }, [show, clear]);

  async function disconnect() {
    clear();
    setLoading(true);
    try {
      const response = await fetch("/api/analytics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "lock" }),
        redirect: "error",
      });
      if (!response.ok && response.status !== 401) throw new Error();
    } catch {
      setError("기기 연결을 해제하지 못했어요. 연결을 확인해 주세요.");
    } finally {
      setLoading(false);
    }
  }

  if (!events)
    return (
      <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
        {loading ? (
          <p role="status">관리 화면을 준비하고 있어요…</p>
        ) : (
          <>
            {error ? (
              <p role="alert">{error}</p>
            ) : (
              <p>이 브라우저에서 통합 대시보드 전용 링크를 먼저 열어 주세요.</p>
            )}
            <PillButton onClick={show}>다시 조회</PillButton>
          </>
        )}
      </div>
    );
  const alerts = events.filter((e) =>
    e.review_target?.startsWith("design-pr-"),
  );
  const feedback = events.filter(
    (e) => e.kind === "feedback" && !e.review_target?.startsWith("design-pr-"),
  );
  const filtered = feedback.filter(
    (e) =>
      (!target || target === e.review_target) &&
      (!status || status === (e.review_status ?? "received")),
  );
  const targets = [
    ...new Set(
      feedback.map((e) => e.review_target).filter((t): t is string => !!t),
    ),
  ];
  const rated = feedback.filter((e) => e.rating != null);
  const mean = rated.length
    ? (
        rated.reduce((sum, e) => sum + (e.rating ?? 0), 0) / rated.length
      ).toFixed(1)
    : "—";
  const generated = events.filter((e) => e.kind === "generation");
  const ai = generated.filter((e) => e.mode === "ai");
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <PillLink href="/ko/ai-infra/admin/analytics" prefetch={false}>
          POKIT 통합 대시보드
        </PillLink>
        <PillButton disabled={loading} onClick={disconnect}>
          기기 연결 해제
        </PillButton>
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Object.entries({
          "AI 작성": ai.length,
          "템플릿·예시": generated.length - ai.length,
          "받은 의견": feedback.length,
          "평균 평점 (5점)": mean,
        }).map(([label, value]) => (
          <div key={label} className="border-t border-ink/15 py-5">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mt-1 text-3xl font-bold">{value}</dd>
          </div>
        ))}
      </dl>
      <DesignApproval send={request} alerts={alerts} />
      <section className="mt-6 border-t border-ink/15 pt-5">
        <h2 className="text-xl font-bold">직군별 의견</h2>
        <dl className="mt-4 flex flex-wrap gap-x-7 gap-y-3">
          {roles.map((role) => (
            <div key={role}>
              <dt className="text-sm text-muted">{role}</dt>
              <dd className="font-semibold">
                {feedback.filter((item) => item.role === role).length}건
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-sm text-muted">
          공유 문서에 제출된 의견{" "}
          {
            feedback.filter(
              (item) =>
                item.mode === "shared" &&
                (!item.review_target ||
                  item.review_target.startsWith("brief-")),
            ).length
          }
          건 · 가져온 문서에 제출된 의견{" "}
          {feedback.filter((item) => item.mode === "imported").length}건
        </p>
      </section>
      <section className="mt-6 space-y-4 border-t border-ink/15 pt-5">
        <h2 className="text-xl font-bold">Web Brief v{version} 배포 현황</h2>
        <div className="flex flex-wrap items-center gap-4">
          <PillButton
            disabled={downloads === "조회 중"}
            onClick={async () => {
              setDownloads("조회 중");
              try {
                const response = await fetch(
                  "https://api.github.com/repos/yonghk423/pokit-web/releases/tags/web-brief-v" +
                    version,
                  {
                    credentials: "omit",
                    referrerPolicy: "no-referrer",
                    signal: AbortSignal.timeout(6000),
                  },
                );
                if (!response.ok) throw new Error();
                const release = await response.json();
                const count = release.assets.find(
                  (asset: { name: string }) => asset.name === "web-brief.zip",
                )?.download_count;
                if (!Number.isSafeInteger(count)) throw new Error();
                setDownloads(count + "회");
              } catch {
                setDownloads("GitHub 조회 실패 · 잠시 후 다시 시도하세요.");
              }
            }}
          >
            GitHub 다운로드 조회
          </PillButton>
          <span role="status">{downloads}</span>
        </div>
        <p className="text-sm text-muted">
          이 버전의 GitHub ZIP 다운로드 누계입니다. 반복 다운로드가 포함되며,
          Codex 설치 횟수와 POKIT 직접 다운로드, 고유 사용자 수는 집계하지
          않습니다.
        </p>
      </section>
      <h2 className="mt-9 mb-4 text-xl font-bold">최근 건의 및 의견</h2>
      <div className="flex gap-4 flex-wrap mb-4">
        <select
          aria-label="검토 대상"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
        >
          <option value="">모든 검토 대상</option>
          {targets.map((t) => (
            <option key={t} value={t}>
              {reviewName(t)}
            </option>
          ))}
        </select>
        <select
          aria-label="처리 상태 필터"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">모든 상태</option>
          {Object.entries(statuses).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <span>{filtered.length}건</span>
      </div>
      {error && <p role="alert">{error}</p>}
      {!filtered.length && <p>조건에 맞는 의견이 없습니다.</p>}
      {filtered.map((e, i) => (
        <article key={e.id ?? i} className="mb-3 border-t border-ink/15 py-5">
          <div className="mb-3 flex justify-between flex-wrap gap-3">
            <strong>
              {e.review_target
                ? reviewName(e.review_target)
                : "기존 기획서 · 대상 미기록"}
            </strong>
            {e.id && (
              <select
                aria-label="처리 상태"
                value={e.review_status ?? "received"}
                disabled={loading}
                onChange={async (event) => {
                  if (!e.id) return;
                  const status = event.target.value as keyof typeof statuses;
                  setLoading(true);
                  setError("");
                  try {
                    const response = await request({
                      action: "status",
                      id: e.id,
                      status,
                    });
                    if (response.status === 401) return;
                    if (!response.ok) throw new Error();
                    setEvents((await response.json()).events);
                  } catch {
                    setError("상태를 저장하지 못했습니다. 다시 시도하세요.");
                  } finally {
                    setLoading(false);
                  }
                }}
              >
                {Object.entries(statuses).map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            )}
          </div>
          <p className="text-sm text-muted">
            <strong className="text-green">
              {e.rating == null ? "건의" : e.rating + "점"}
            </strong>{" "}
            · {e.role} ·{" "}
            {(!e.review_target || e.review_target.startsWith("brief-")) &&
              (e.mode === "shared" ? "공유 문서 · " : modes[e.mode] + " · ")}
            {new Date(e.created_at).toLocaleString("ko-KR", {
              timeZone: "Asia/Seoul",
            })}
          </p>
          {e.suggestion_document && (
            <p className="mt-3 whitespace-pre-wrap">{e.suggestion_document}</p>
          )}
          <p className="mt-2 break-all whitespace-pre-wrap">
            {e.comment || "작성한 의견 없음"}
          </p>
        </article>
      ))}
    </>
  );
}
