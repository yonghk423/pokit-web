import { useEffect, useEffectEvent, useState } from "react";

type Report =
  | { type: "status"; state: "live"; names: string[]; guests: number }
  | { type: "status"; state: "connecting" | "offline" | "unconfigured" | "waiting" };

const stateText = {
  connecting: "접속 현황 연결 중",
  offline: "접속 현황 재연결 중",
  waiting: "운영 서버 연결 확인 중",
  unconfigured: "접속 현황 설정 필요",
};

export function VillageMonitor({ refresh, operator = false }: { refresh: () => Promise<boolean>; operator?: boolean }) {
  const [report, setReport] = useState<Report>({ type: "status", state: "connecting" });
  const [stale, setStale] = useState(false);
  const reload = useEffectEvent(refresh);
  useEffect(() => {
    let ended = false, running = false, queued = false, delay = 1000;
    let socket: WebSocket | undefined, retry: number;
    async function update() {
      if (ended || document.hidden) return;
      if (running) { queued = true; return; }
      running = true;
      const fresh = await reload();
      if (!ended) setStale(!fresh);
      running = false;
      if (queued) { queued = false; void update(); }
    }
    function connect() {
      if (ended || socket) return;
      const ws = new WebSocket("ws://127.0.0.1:3118/village");
      socket = ws;
      ws.onmessage = ({ data }) => {
        if (ended || socket !== ws) return;
        const event: Report | { type: "feed" } = JSON.parse(data);
        if (event.type === "feed") void update();
        else if (event.type === "status") {
          delay = 1000;
          setReport(event);
        }
      };
      ws.onclose = () => {
        if (ended || socket !== ws) return;
        socket = undefined;
        setReport({ type: "status", state: "offline" });
        retry = window.setTimeout(connect, delay);
        delay = Math.min(delay * 2, 30_000);
      };
    }
    connect();
    // Reconcile missed events, moderation changes and direct DB edits.
    const check = window.setInterval(update, 60_000);
    document.addEventListener("visibilitychange", update);
    return () => {
      ended = true;
      window.clearInterval(check);
      window.clearTimeout(retry);
      document.removeEventListener("visibilitychange", update);
      socket?.close();
    };
  }, []);
  const live = report.state === "live";
  const connecting = report.state === "connecting" || report.state === "waiting";
  return (
    <aside className="mt-[12px] mb-[16px] rounded-[14px] border border-village-ink/25 bg-village-surface px-[16px] py-[12px] text-village-ink [font:500_13px/1.6_var(--daylight-handwriting,system-ui),sans-serif]" aria-label="빌리지 운영 현황" lang="ko">
      <div className="flex flex-wrap items-center justify-between gap-x-[12px] gap-y-[6px]">
        <span>{operator ? "운영 피드 · 운영자" : "운영 피드 · 읽기 전용"}</span>
        <span role="status" className="inline-flex min-h-5 items-center gap-[7px] font-[650]">
          <span
            aria-hidden="true"
            className={`size-[7px] shrink-0 rounded-full border border-current ${live ? "bg-current" : ""} ${connecting ? "motion-safe:animate-pulse" : ""}`}
          />
          {live ? "접속 중 " + (report.names.length + report.guests) + "명" : stateText[report.state]}
        </span>
      </div>
      {live && (report.names.length > 0 || report.guests > 0) && (
        <div className="mt-[10px] flex max-h-[144px] flex-wrap items-center gap-x-[12px] gap-y-[6px] overflow-auto border-t border-current/20 pt-[10px] wrap-anywhere">
          {report.names.map(name => <bdi className="rounded-[12px] bg-village-paper px-[9px] py-px text-village-ink" key={name}>{name}</bdi>)}
          {report.guests > 0 && <span>익명 접속 {report.guests}건</span>}
        </div>
      )}
      {stale && <div role="status">피드 업데이트 지연 · 자동으로 다시 시도합니다</div>}
    </aside>
  );
}
