// Development only. One upstream subscription per workstation, no publication,
// no presence registration and no forwarding of downstream client messages.
import { RealtimeClient } from "@supabase/realtime-js";
import { jwtDecrypt } from "jose";
import { WebSocketServer, WebSocket } from "ws";
import { audience, issuer, realtimeUrl, topic } from "../src/lib/village-live.mjs";

export async function readBadge(value, secret, kind) {
  if (typeof value !== "string" || value.length > 1024) return;
  try {
    const { payload } = await jwtDecrypt(value, secret, {
      issuer, audience, requiredClaims: ["iat", "exp", "jti"],
      keyManagementAlgorithms: ["dir"], contentEncryptionAlgorithms: ["A256GCM"],
    });
    if (payload.kind === kind && typeof payload.jti === "string") return payload;
  } catch {
    // Ignore malformed, forged and expired packets from the public channel.
  }
}

export async function visitors(state, secret) {
  const badges = new Set(Object.values(state).flat().map(item => item?.badge));
  const names = new Set();
  const guests = new Set();
  for (const value of badges) {
    const visitor = await readBadge(value, secret, "visitor");
    if (!visitor) continue;
    if (visitor.nickname) names.add(visitor.nickname);
    else guests.add(visitor.jti);
  }
  return { names: [...names].sort(), guests: guests.size };
}

export function observe(env, publish, client = key =>
  new RealtimeClient(realtimeUrl, { params: { apikey: key } })) {
  const key = env.VILLAGE_OBSERVER_KEY;
  const apikey = env.VILLAGE_REALTIME_PUBLISHABLE_KEY;
  if (!/^[a-f0-9]{64}$/.test(key ?? "") || !apikey?.startsWith("sb_publishable_")) {
    publish({ type: "status", state: "unconfigured" });
    return () => {};
  }
  const secret = Buffer.from(key, "hex");
  const socket = client(apikey);
  const room = socket.channel(topic);
  let ended = false, synced = false, verified = false, revision = 0, lastHint = 0;
  let trailing;
  const update = async () => {
    const current = ++revision;
    if (ended || !synced) return;
    if (!verified) return publish({ type: "status", state: "waiting" });
    const list = await visitors(room.presenceState(), secret);
    if (!ended && current === revision) publish({ type: "status", state: "live", ...list });
  };
  // Verify the producer separately. An empty public channel is not proof of zero visitors.
  async function probe() {
    try {
      const response = await fetch(issuer + "/api/library-notes/v1/live", {
        method: "GET", credentials: "omit", cache: "no-store", redirect: "error",
        signal: AbortSignal.timeout(5500),
      });
      verified = response.ok && !!await readBadge((await response.json()).proof, secret, "probe");
    } catch {
      verified = false;
    }
    await update();
  }
  function hint() {
    if (ended || trailing) return;
    // Broadcast data is untrusted. It can only request one fresh public GET.
    trailing = setTimeout(() => {
      trailing = undefined;
      lastHint = Date.now();
      publish({ type: "feed" });
    }, Math.max(200, lastHint + 2500 - Date.now()));
  }
  room.on("broadcast", { event: "feed" }, hint)
    .on("presence", { event: "sync" }, () => { synced = true; void update(); })
    .subscribe(status => {
      if (ended) return;
      if (status === "SUBSCRIBED") {
        hint();
      } else {
        synced = false;
        revision++;
        publish({ type: "status", state: "offline" });
      }
    });
  void probe();
  const check = setInterval(probe, 60_000);
  return () => {
    ended = true;
    clearTimeout(trailing);
    clearInterval(check);
    void socket.disconnect();
  };
}

export function startMonitor(env, listen = observe, port = 3118) {
  const server = new WebSocketServer({
    host: "127.0.0.1", port, path: "/village", maxPayload: 128,
    verifyClient: ({ req, origin }) => origin === "http://localhost:3000" &&
      req.headers.host === "127.0.0.1:" + req.socket.localPort,
  });
  let stop, latest;
  function reset() {
    stop?.();
    stop = latest = undefined;
  }
  server.on("error", error => {
    console.warn("[village] Monitor could not listen on loopback:", error.code);
  });
  server.on("connection", ws => {
    ws.on("error", () => ws.terminate());
    ws.on("message", () => ws.close(1008, "read only"));
    ws.on("close", () => { if (!server.clients.size) reset(); });
    if (latest) ws.send(latest);
    if (!stop) stop = listen(env, event => {
      const message = JSON.stringify(event);
      if (event.type === "status") latest = message;
      for (const client of server.clients) {
        if (client.readyState === WebSocket.OPEN) client.send(message);
      }
    });
  });
  return { server, close() {
    reset();
    for (const client of server.clients) client.terminate();
    server.close();
  } };
}
