import { useEffect, useRef, useState } from "react";
import type { Visit } from "../visit";
import type { Room } from "./room";
import type { Label } from "./labels";

export type Line = {
  id: string;
  sent: string;
  text: string;
  mine: boolean;
  name: string | null;
  guest: string;
  pose: number;
};

type Change =
  | {
      action: "send";
      request: string;
      text: string;
      share: boolean;
      pose: number;
    }
  | { action: "block" | "remove"; id: string };

async function request(
  visit: Visit,
  body: Change | { action: "list" },
  signal: AbortSignal,
) {
  for (let attempt = 0; ; attempt++) {
    if (visit.member && visit.changed) throw 401;
    const res = await fetch("/api/library-notes/v1/live/messages", {
      method: "POST",
      cache: "no-store",
      redirect: "error",
      credentials: visit.member ? "same-origin" : "omit",
      headers: {
        "Content-Type": "application/json",
        "x-cafe-cast": "2",
        ...visit.presenceHeaders(),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
    });
    if (res.status === 401 && visit.member && !attempt && !signal.aborted) {
      await visit.renewSession().catch(() => {
        throw 401;
      });
      continue;
    }
    if (!res.ok) throw res.status;
    const { messages } = await res.json();
    if (!Array.isArray(messages)) throw Error();
    return messages as Line[];
  }
}

function problem(code: unknown): Label {
  switch (code) {
    case 429:
      return "tooFast";
    case 400:
      return "badText";
    case 401:
      return "expired";
    case 403:
      return "readOnly";
    default:
      return "error";
  }
}

// One subscription per room. Coalesce bursts, and re-read after reconnects or missed hints.
export function useMessages(
  visit: Visit,
  room: Room | null | undefined,
  paused: boolean,
) {
  const [lines, setLines] = useState<Line[]>();
  const [failure, setFailure] = useState<Label>();
  const [writeError, setWriteError] = useState<Label>();
  const [busy, setBusy] = useState(false);
  const write = useRef<AbortController | null>(null);
  const version = useRef(0);
  const refresh = useRef<() => void>(() => {});
  const listen = room?.onMessages;

  useEffect(() => {
    return () => {
      write.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (paused) return;
    const controller = new AbortController();
    let running = false,
      missed = false,
      last = 0;
    let timer: number | undefined;
    function schedule() {
      if (document.hidden || controller.signal.aborted) return;
      if (running) {
        missed = true;
        return;
      }
      if (timer === undefined)
        timer = window.setTimeout(load, Math.max(0, last + 900 - Date.now()));
    }
    async function load() {
      timer = undefined;
      if (document.hidden || controller.signal.aborted) return;
      running = true;
      last = Date.now();
      const atStart = version.current;
      try {
        const next = await request(
          visit,
          { action: "list" },
          controller.signal,
        );
        if (
          !controller.signal.aborted &&
          version.current === atStart &&
          !write.current
        ) {
          setLines(next);
          setFailure(undefined);
        }
      } catch (error) {
        if (!controller.signal.aborted && version.current === atStart) {
          setFailure(problem(error));
          if (error === 401 || error === 403) setLines([]);
        }
      } finally {
        running = false;
        if (missed) {
          missed = false;
          schedule();
        }
      }
    }
    refresh.current = schedule;
    const off = listen?.(schedule);
    const interval = window.setInterval(schedule, listen ? 60000 : 12000);
    document.addEventListener("visibilitychange", schedule);
    window.addEventListener("online", schedule);
    schedule();
    return () => {
      controller.abort();
      off?.();
      clearInterval(interval);
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
      window.removeEventListener("online", schedule);
    };
  }, [visit, listen, paused]);

  async function change(body: Change) {
    if (write.current || paused) return false;
    const controller = new AbortController();
    write.current = controller;
    version.current++;
    setBusy(true);
    setWriteError(undefined);
    try {
      const result = await request(visit, body, controller.signal);
      if (controller.signal.aborted) return false;
      setLines(result);
      setFailure(undefined);
      return true;
    } catch (error) {
      if (!controller.signal.aborted) setWriteError(problem(error));
      return false;
    } finally {
      version.current++;
      write.current = null;
      if (!controller.signal.aborted) {
        setBusy(false);
        refresh.current();
      }
    }
  }
  return {
    lines,
    change,
    busy,
    failure,
    writeError,
    retry: () => refresh.current(),
    edit: () => setWriteError(undefined),
  };
}
