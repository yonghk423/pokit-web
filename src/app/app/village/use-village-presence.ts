import { useEffect, useState } from "react";
import { issuer, realtimeUrl, topic } from "@/lib/village-live.mjs";
import type { Visit } from "./visit";

// A retained WebView can be on a different native tab while document.hidden
// is still false. Stop reporting on either kind of pause.
export function useVillagePresence(visit: Pick<Visit, "presenceHeaders">, active: boolean, profile: string) {
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || location.origin !== issuer || !active || paused) return;
    let cancel: (() => void) | undefined;
    function stop() {
      cancel?.();
      cancel = undefined;
    }
    function start() {
      if (document.hidden) return stop();
      if (cancel) return;
      const abort = new AbortController();
      let timer: number;
      let disconnect: (() => void) | undefined;
      cancel = () => {
        abort.abort();
        clearTimeout(timer);
        disconnect?.();
      };
      async function report() {
        if (abort.signal.aborted) return;
        try {
          const headers = visit.presenceHeaders();
          const response = await fetch("/api/library-notes/v1/live", {
            method: "POST", cache: "no-store", redirect: "error", body: "{}",
            credentials: headers["x-village-csrf"] ? "same-origin" : "omit",
            headers: { "Content-Type": "application/json", ...headers },
            signal: AbortSignal.any([abort.signal, AbortSignal.timeout(8500)]),
          });
          if (!response.ok) throw Error();
          const data = await response.json();
          const { RealtimeClient } = await import("@supabase/realtime-js");
          if (abort.signal.aborted) return;
          disconnect?.();
          const socket = new RealtimeClient(realtimeUrl, { params: { apikey: data.apikey } });
          const channel = socket.channel(topic, { config: { presence: { enabled: false } } });
          disconnect = () => { void socket.disconnect(); };
          channel.subscribe(state => {
            if (state === "SUBSCRIBED" && !abort.signal.aborted)
              void channel.track({ badge: data.badge }).catch(() => {});
          });
          timer = window.setTimeout(report, 12 * 60_000);
        } catch {
          if (!abort.signal.aborted) timer = window.setTimeout(report, 60_000);
        }
      }
      void report();
    }
    document.addEventListener("visibilitychange", start);
    window.addEventListener("pageshow", start);
    window.addEventListener("pagehide", stop);
    start();
    return () => {
      stop();
      document.removeEventListener("visibilitychange", start);
      window.removeEventListener("pageshow", start);
      window.removeEventListener("pagehide", stop);
    };
  }, [visit, active, paused, profile]);
  return setPaused;
}
