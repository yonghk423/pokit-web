import { readSeat, rememberSeat } from "./cafe/seat";
import { joinCafe, type Activity, type Room } from "./cafe/room";
import { useEffect, useState, useEffectEvent } from "react";
import { issuer, realtimeUrl, topic } from "@/lib/village-live.mjs";
import type { Visit } from "./visit";

// A retained WebView can be on a different native tab while document.hidden
// is still false. Stop reporting on either kind of pause.
export function useVillagePresence(
  visit: Pick<Visit, "presenceHeaders" | "renewSession">,
  active: boolean,
  profile: string,
  inCafe: boolean,
  paused: boolean,
) {
  const [room, setRoom] = useState<Room | null>();
  const [waves, setWaves] = useState<Record<string, number>>({});
  const [sharing, setSharing] = useState("");
  const share = !!profile && sharing === profile;
  const shareName = (yes: boolean) => setSharing(yes ? profile : "");
  const [activity, setActivity] = useState<Activity>(readSeat);
  useEffect(() => {
    if (inCafe) rememberSeat(activity);
  }, [activity, inCafe]);
  function change(next: Activity) {
    setActivity(next);
    room?.update(next);
  }
  const current = useEffectEvent(() => activity);
  useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" ||
      location.origin !== issuer ||
      !active ||
      paused
    )
      return;
    const waveTimers = new Map<string, number>();
    function wave(id: string, code: number) {
      clearTimeout(waveTimers.get(id));
      setWaves((prev) => ({ ...prev, [id]: code }));
      waveTimers.set(
        id,
        window.setTimeout(() => {
          waveTimers.delete(id);
          setWaves((prev) => {
            const next = { ...prev };
            delete next[id];
            return next;
          });
        }, 2700),
      );
    }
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
        for (const timer of waveTimers.values()) clearTimeout(timer);
        waveTimers.clear();
        setWaves({});
        setRoom(undefined);
      };
      async function report(renew = true): Promise<void> {
        if (abort.signal.aborted) return;
        try {
          const headers = visit.presenceHeaders();
          if (inCafe) headers["x-cafe"] = share ? "share" : "anonymous";
          const response = await fetch("/api/library-notes/v1/live", {
            method: "POST",
            cache: "no-store",
            redirect: "error",
            body: "{}",
            credentials: headers["x-village-csrf"] ? "same-origin" : "omit",
            headers: { "Content-Type": "application/json", ...headers },
            signal: AbortSignal.any([abort.signal, AbortSignal.timeout(8500)]),
          });
          if (
            response.status === 401 &&
            inCafe &&
            renew &&
            !abort.signal.aborted
          ) {
            await visit.renewSession();
            return report(false);
          }
          if (!response.ok || abort.signal.aborted) throw Error();
          const data = await response.json();
          const { RealtimeClient } = await import("@supabase/realtime-js");
          if (abort.signal.aborted) return;
          disconnect?.();
          const socket = new RealtimeClient(realtimeUrl, {
            params: { apikey: data.apikey },
          });
          const channel = socket.channel(topic, {
            config: { presence: { enabled: false } },
          });
          const leave =
            inCafe && data.card
              ? joinCafe(socket, data.card, () => current(), setRoom, wave)
              : undefined;
          disconnect = () => {
            leave?.();
            void socket.removeAllChannels().finally(() => socket.disconnect());
          };
          channel.subscribe((state) => {
            if (state === "SUBSCRIBED" && !abort.signal.aborted)
              void channel.track({ badge: data.badge }).catch(() => {});
          });
          timer = window.setTimeout(() => void report(), 12 * 60_000);
        } catch {
          if (!abort.signal.aborted) {
            if (inCafe) setRoom(null);
            timer = window.setTimeout(() => void report(), 15000);
          }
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
  }, [visit, active, paused, profile, inCafe, share]);
  return { room, waves, share, shareName, activity, change };
}
