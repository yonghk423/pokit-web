import { parseArgs } from "node:util";
import {
  readFileSync,
  writeFileSync,
  appendFileSync,
  mkdirSync,
} from "node:fs";
import { compare, markdown } from "./report.mjs";
import { snapshot } from "./snapshot.mjs";

const { values } = parseArgs({
  options: {
    base: { type: "string" },
    baseline: { type: "string" },
    ci: { type: "boolean" },
    json: { type: "boolean" },
  },
});
if (values.base && values.baseline)
  throw Error("Choose either --base or --baseline");
const base = values.baseline
  ? JSON.parse(readFileSync(values.baseline, "utf8"))
  : snapshot(values.base ?? "HEAD");
const report = compare(base, snapshot());
const md = markdown(report, values.ci ? process.env.PR_HEAD : undefined);
const json = JSON.stringify(report, null, 2);
console.log(values.json ? json : md);
if (values.ci) {
  mkdirSync("design-report", { recursive: true });
  writeFileSync("design-report/review.json", json);
  writeFileSync("design-report/review.md", md);
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
}
if (report.errors) process.exitCode = 1;
