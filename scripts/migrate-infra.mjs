// Pipe the read-only CLI JSON result for public.pokit_analytics into stdin.
// Only creates missing slots. A rerun must never replace newer live records.
import fs from "node:fs";
import { isDeepStrictEqual } from "node:util";
import {
  query,
  mutate,
  documentFor,
  records,
} from "../src/lib/analytics/sanity.ts";
import { settingsSchema } from "../src/lib/analytics/service.ts";
process.env.INFRA_SANITY_TOKEN ??= process.env.SANITY_API_WRITE_TOKEN;
const rows = JSON.parse(fs.readFileSync(0, "utf8")).rows;
if (
  !rows.some((r) => r.id === "latest") ||
  !settingsSchema.safeParse(rows.find((r) => r.id === "settings")?.payload)
    .success
)
  throw Error("Incomplete export");
const archive = JSON.parse(
  fs.readFileSync("src/lib/analytics/growth/archive.json", "utf8"),
);
const { seo, work, ...history } = archive;
const all = [
  ...rows,
  { id: "archive", payload: history },
  ...seo.map((payload) => ({ id: "seo:" + payload.date, payload })),
  ...work.map((payload) => ({ id: "geo:" + payload.date, payload })),
];
const count = 'count(*[_id in path("infra.v1.**")])';
if ((await query(count, {}, true)) !== 0 || !(await query(count)))
  throw Error("Check protected namespace");
await mutate(all.map((r) => ({ createIfNotExists: documentFor(r) })));
const stored = await records("slot in $slots", { slots: all.map((r) => r.id) });
if ((await query(count, {}, true)) !== 0)
  throw Error("Unexpected anonymous result");
for (const r of all) {
  const dest = stored.find((d) => d.id === r.id);
  if (
    !dest ||
    !isDeepStrictEqual(r.payload, dest.payload) ||
    (r.updated_at && r.updated_at !== dest.updated_at)
  )
    throw Error("Mismatch " + r.id);
}
console.log(
  "Verified",
  rows.length,
  "dashboard rows,",
  work.length,
  "GEO,",
  seo.length,
  "SEO,",
  Object.keys(history.site).length,
  "search dates; anonymous records 0",
);
