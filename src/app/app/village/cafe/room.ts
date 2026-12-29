import type { RealtimeClient } from "@supabase/realtime-js";

export const reactions = ["👋", "❤️", "👏", "☕"] as const;
export const drinks = ["☕", "🍵", "🍫", "🍪"] as const;
export type Activity = { pose: number; drink: number };
type Identity = { id: string; name?: string; expires: number };
export type Guest = Activity & Identity & { self: boolean };
export type Room = {
  visitors: Guest[];
  update: (activity: Activity) => void;
  react: (code: number) => Promise<boolean>;
  onMessages: (fn: () => void) => () => void;
};
export type Update = (room: Room | null) => void;
export function joinCafe(
  socket: RealtimeClient,
  ticket: string,
  current: () => Activity,
  publish: Update,
  wave: (id: string, code: number) => void,
) {
  const room = socket.channel("village:cafe:v1", {
    config: { broadcast: { self: true, ack: true } },
  });
  const identities = new Map<string, Identity>();
  const abort = new AbortController();
  let pending = false,
    dirty = false,
    connected = false,
    lastWave = 0;
  let retry: number | undefined;
  let members = new Map<string, Guest>();
  let trackRetry: number | undefined;
  function lostTrack() {
    if (!connected) return;
    publish(null);
    clearTimeout(trackRetry);
    trackRetry = window.setTimeout(() => update(current()), 5000);
  }
  const update = (activity: Activity) => {
    if (connected)
      void room
        .track({ ticket, ...activity })
        .then((result) => {
          if (result !== "ok") lostTrack();
        })
        .catch(lostTrack);
  };
  const react = async (code: number) => {
    if (!connected || !reactions[code] || Date.now() - lastWave < 1500)
      return false;
    lastWave = Date.now();
    return (
      (await room.send({
        type: "broadcast",
        event: "hello",
        payload: { ticket, code },
      })) === "ok"
    );
  };
  async function sync() {
    if (!connected) return;
    if (pending) {
      dirty = true;
      return;
    }
    pending = true;
    try {
      const state = Object.values(
        room.presenceState<{ ticket: string; pose: number; drink: number }>(),
      )
        .flat()
        .filter(
          (row) => typeof row.ticket === "string" && row.ticket.length <= 1024,
        );
      const tickets = new Set(state.map((r) => r.ticket));
      for (const key of identities.keys())
        if (!tickets.has(key)) identities.delete(key);
      const missing = [...tickets].filter((k) => !identities.has(k));
      for (let i = 0; i < missing.length; i += 64) {
        const batch = missing.slice(i, i + 64);
        const res = await fetch("/api/library-notes/v1/live/visitors", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "omit",
          signal: AbortSignal.any([abort.signal, AbortSignal.timeout(8000)]),
          body: JSON.stringify(batch),
        });
        if (!res.ok) throw Error();
        const cards: (Identity | null)[] = await res.json();
        cards.forEach((card, j) => {
          if (card) identities.set(batch[j], card);
        });
      }
      if (!connected || dirty) return;
      clearTimeout(retry);
      members = new Map();
      for (const row of state) {
        const identity = identities.get(row.ticket);
        if (!identity || identity.expires * 1000 <= Date.now()) continue;
        const pose =
          Number.isInteger(row.pose) && row.pose >= 0 && row.pose < 6
            ? row.pose
            : 0;
        const drink =
          Number.isInteger(row.drink) && drinks[row.drink] ? row.drink : -1;
        const prev = members.get(identity.id);
        if (!prev?.self)
          members.set(identity.id, {
            ...identity,
            pose,
            drink,
            self: row.ticket === ticket,
          });
      }
      const visitors = [...members.values()].sort(
        (a, b) => Number(b.self) - Number(a.self) || a.id.localeCompare(b.id),
      );
      if (visitors.some((v) => v.self))
        publish({ visitors, update, react, onMessages });
      else if (identities.has(ticket)) publish(null);
    } catch {
      if (connected) {
        publish(null);
        clearTimeout(retry);
        retry = window.setTimeout(sync, 5000);
      }
    } finally {
      pending = false;
      if (dirty) {
        dirty = false;
        void sync();
      }
    }
  }
  const listeners = new Set<() => void>();
  function onMessages(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }
  const last = new Map<string, number>();
  room
    .on("presence", { event: "sync" }, () => void sync())
    // Untrusted broadcasts are only invalidations. The API determines the visible rows.
    .on("broadcast", { event: "messages" }, () => {
      if (connected) listeners.forEach((notify) => notify());
    })
    .on("broadcast", { event: "hello" }, ({ payload }) => {
      const card = identities.get(payload?.ticket);
      const code = payload?.code;
      if (
        !connected ||
        !card ||
        card.expires * 1000 <= Date.now() ||
        !members.has(card.id) ||
        !Number.isInteger(code) ||
        !reactions[code]
      )
        return;
      if (Date.now() - (last.get(card.id) ?? 0) < 1400) return;
      last.set(card.id, Date.now());
      wave(card.id, code);
    })
    .subscribe((status) => {
      if (abort.signal.aborted) return;
      connected = status === "SUBSCRIBED";
      if (connected) update(current());
      else publish(null);
    });
  const expiry = window.setInterval(sync, 30000);
  return () => {
    connected = false;
    listeners.clear();
    abort.abort();
    clearInterval(expiry);
    clearTimeout(trackRetry);
    clearTimeout(retry);
    // The owner removes both channels before disconnecting the socket.
  };
}
