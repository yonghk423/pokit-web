import fs from "node:fs";
import path from "node:path";
import { planWrapping } from "./lib/wrap-i18n.mjs";

const args = process.argv.slice(2);
const write = args.includes("--write");
const selected = args.filter(arg => arg !== "--write").map(arg => path.resolve(arg));
if (write && !selected.length) throw new Error("--write requires explicit file paths");
const plans = planWrapping(process.cwd());
const targets = selected.length ? new Set(selected) : plans.keys();
let count = 0;
for (const file of targets) {
  const plan = plans.get(file);
  if (!plan) continue;
  if (fs.readFileSync(file, "utf8") !== plan.original) throw new Error("File changed: " + file);
  for (const edit of plan.edits) console.log(path.relative(".", file), edit.line, edit.scope, edit.key);
  count += plan.edits.length;
  if (write) fs.writeFileSync(file, plan.content);
}
console.log(write ? `변환 ${count}건. i18n:extract로 신규 키를 확인하세요.` : `미리보기 ${count}건. 변경된 파일 없음.`);
