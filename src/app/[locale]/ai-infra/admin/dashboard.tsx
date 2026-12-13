"use client";

import { useState } from "react";
import type { WorkspaceEvent } from "@/lib/ai/store";
import { modes } from "@/lib/ai/brief";

export function Dashboard() {
  const [events, setEvents] = useState<WorkspaceEvent[] | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  if (!events)
    return (
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          const key = new FormData(e.currentTarget).get("key");
          setError("");
          setLoading(true);
          try {
            const res = await fetch("/api/ai", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: "Bearer " + key,
              },
              body: JSON.stringify({ action: "stats" }),
            });
            const data = await res.json();
            if (res.ok) setEvents(data.events);
            else setError(data.error);
          } catch {
            setError("다시 시도해 주세요.");
          } finally {
            setLoading(false);
          }
        }}
      >
        <label className="block min-w-0 max-w-md flex-1 text-sm font-semibold">
          관리자 키
          <input
            className="mt-2 block w-full rounded-xl border border-ink/15 bg-white/80 px-4 py-3"
            type="password"
            name="key"
            required
            autoComplete="off"
          />
        </label>
        <button
          disabled={loading}
          className="cursor-pointer rounded-full bg-ink px-7 py-3 text-sm font-semibold text-white"
        >
          {loading ? "확인 중" : "조회"}
        </button>
        {error && (
          <p role="alert" className="w-full text-rose-700">
            {error}
          </p>
        )}
      </form>
    );
  const feedback = events.filter((e) => e.kind === "feedback");
  const mean = feedback.length
    ? (
        feedback.reduce((sum, e) => sum + (e.rating ?? 0), 0) / feedback.length
      ).toFixed(1)
    : "—";
  const generated = events.filter((e) => e.kind === "generation");
  const ai = generated.filter((e) => e.mode === "ai");
  return (
    <>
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
      <div className="mt-9 mb-4 flex justify-between">
        <h2 className="text-xl font-bold">최근 의견</h2>
        <button
          className="cursor-pointer text-sm underline"
          onClick={() => setEvents(null)}
        >
          화면 잠그기
        </button>
      </div>
      {!feedback.length && <p>아직 받은 의견이 없습니다.</p>}
      {feedback.map((e, i) => (
        <article key={i} className="mb-3 border-t border-ink/15 py-5">
          <p className="text-sm text-muted">
            <strong className="text-green">{e.rating}점</strong> · {e.role} ·{" "}
            {e.mode === "shared" ? "공유 문서" : modes[e.mode]} ·{" "}
            {new Date(e.created_at).toLocaleString("ko-KR", {
              timeZone: "Asia/Seoul",
            })}
          </p>
          <p className="mt-2 break-all whitespace-pre-wrap">
            {e.comment || "작성한 의견 없음"}
          </p>
        </article>
      ))}
    </>
  );
}
