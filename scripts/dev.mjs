import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { setTimeout } from "node:timers/promises";

const require = createRequire(import.meta.url);
const next = require.resolve("next/dist/bin/next");
const args = process.argv.slice(2);
const fixtureRoot = resolve("../pokit/scripts/village-dev");
const fixtureEntry = resolve(fixtureRoot, "server.mjs");
const fixtureRpc = "http://127.0.0.1:3117/rest/v1/rpc/village_feed";

let fixture;
let monitor;
let web;
let stopping = false;

function stop(signal = "SIGTERM") {
  stopping = true;
  monitor?.close();
  monitor = undefined;
  fixture?.kill(signal);
  web?.kill(signal);
}

process.once("SIGINT", () => {
  process.exitCode = 130;
  stop("SIGINT");
});
process.once("SIGTERM", () => {
  process.exitCode = 143;
  stop();
});

async function fixtureIsReady() {
  try {
    const response = await fetch(fixtureRpc, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-village-service": "development" },
      body: JSON.stringify({ action: "public", data: { before: null }, doc: null, token: null, csrf: null }),
      signal: AbortSignal.timeout(500),
    });
    return response.ok && Array.isArray((await response.json())?.posts);
  } catch {
    return false;
  }
}

async function startFixture() {
  if (await fixtureIsReady()) {
    console.log("[village] Using the test server already running on 127.0.0.1:3117.");
    return;
  }
  if (stopping) return;
  if (!existsSync(fixtureEntry)) {
    console.warn("[village] Test server missing. Place the pokit checkout next to pokit-web.");
    return;
  }

  // The existing fixture binds to loopback and defaults to an in-memory database.
  fixture = spawn(process.execPath, [fixtureEntry], { cwd: fixtureRoot, env: {}, stdio: "inherit" });
  fixture.on("error", (error) => console.error("[village] Could not start the test server:", error.message));
  fixture.on("exit", () => {
    if (!stopping) console.error("[village] The local test server exited. Check its output for details.");
  });

  const deadline = Date.now() + 10_000;
  while (!stopping && fixture.pid && fixture.exitCode === null && fixture.signalCode === null) {
    if (await fixtureIsReady()) return;
    if (Date.now() >= deadline) {
      console.warn("[village] The local test server is still starting. Retry the feed once it is ready.");
      return;
    }
    await setTimeout(200);
  }
}

if (!process.env.CI && !process.env.VERCEL &&
    (!process.env.NODE_ENV || process.env.NODE_ENV === "development") &&
    !args.some((arg) => arg === "--help" || arg === "-h")) {
  const { loadEnvConfig, resetEnv } = require("@next/env");
  const { combinedEnv } = loadEnvConfig(process.cwd(), true);
  const useSupabase = combinedEnv.VILLAGE_LOCAL_AUTH === "supabase";
  const portIndex = args.findIndex(arg => arg === "--port" || arg === "-p");
  const port = args.find(arg => arg.startsWith("--port="))?.slice(7) ??
    (portIndex < 0 ? process.env.PORT ?? "3000" : args[portIndex + 1]);
  const config = {
    VILLAGE_REALTIME_PUBLISHABLE_KEY: combinedEnv.VILLAGE_REALTIME_PUBLISHABLE_KEY,
    VILLAGE_OBSERVER_KEY: combinedEnv.VILLAGE_OBSERVER_KEY,
  };
  resetEnv();
  if (port === "3000" && !stopping) {
    const { startMonitor } = await import("./village-monitor.mjs");
    if (!stopping) monitor = startMonitor(config);
  }
  if (!useSupabase) await startFixture();
}

if (!stopping) {
  web = spawn(process.execPath, [next, "dev", ...args], { stdio: "inherit" });
  web.on("error", (error) => {
    console.error("[dev] Could not start Next.js:", error.message);
    process.exitCode = 1;
    stop();
  });
  web.on("exit", (code, signal) => {
    if (!stopping) process.exitCode = code ?? (signal === "SIGINT" ? 130 : 1);
    web = undefined;
    stop();
  });
}
