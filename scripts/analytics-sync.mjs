// Optional local sync. Only the bounded Google report goes to the private dashboard.
import { readFile } from "node:fs/promises";
import { accessToken, collect } from "../src/lib/analytics/google.ts";
import { sourceIds } from "../src/lib/analytics/model.ts";
const key = process.env.WORKSPACE_ADMIN_TOKEN;
const path = process.env.GSC_SERVICE_ACCOUNT_KEY_FILE;
if (!key || !path)
  throw new Error(
    "Set WORKSPACE_ADMIN_TOKEN and GSC_SERVICE_ACCOUNT_KEY_FILE.",
  );
async function request(body) {
  const r = await fetch("https://www.pokitstory.com/api/analytics", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(90000),
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error("Dashboard HTTP " + r.status);
  return r.json();
}
const { settings, google } = await request({ action: "view" });
if (!settings.app || !settings.web)
  throw new Error("Save both GA4 property IDs in the dashboard first.");
if (google) throw new Error("Use the server collector in the dashboard.");
const token = accessToken(await readFile(path, "utf8"));
const rows = await Promise.all(
  sourceIds.map((source) =>
    collect(source, source === "search" ? "" : settings[source], token),
  ),
);
if (rows.every((s) => s.error)) throw new Error("No Google report available.");
const board = await request({ action: "sync", rows });
for (const id of sourceIds) {
  const result = board.snapshots[id];
  console.log(id, result.error || result.end);
}
console.log(
  "Briefing",
  board.reports[0]?.day,
  board.reports[0]?.ai ? "AI" : "rules",
);
