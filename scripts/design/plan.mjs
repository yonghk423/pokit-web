import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { planReuse } from "../../src/design-system/reuse.ts";
import { snapshot } from "./snapshot.mjs";

const { values, positionals } = parseArgs({
  options: { snapshot: { type: "boolean" }, json: { type: "boolean" } },
  allowPositionals: true,
});
const query = positionals.join(" ").trim();
if (!query) throw Error('npm run design:plan -- "글 카드에 저장 버튼 추가"');
const current = snapshot();
const plan = planReuse(query);
for (const candidate of plan.candidates) {
  if (
    !current.components.some(
      (c) => c.name === candidate.name && c.file === candidate.source,
    )
  )
    throw Error(
      "등록된 export를 찾을 수 없습니다. " +
        candidate.source +
        " " +
        candidate.name,
    );
  candidate.examples = current.uses
    .filter((c) => c.name === candidate.name)
    .slice(0, 3)
    .map((c) => c.file + ":" + c.line);
  candidate.story = "https://www.pokitstory.com" + candidate.story;
}
const words = query
  .toLowerCase()
  .split(/[^a-z0-9]+/)
  .filter((w) => w.length >= 3);
const related = {
  모달: "modal",
  팝업: "modal",
  다이얼로그: "modal",
  미리보기: "preview",
  다운로드: "download",
  "앱 설치": "install",
  책: "book",
  달력: "calendar",
  메인: "home",
  스토어: "store",
  배지: "badge",
  이메일: "email",
  일기: "diary",
};
for (const [ko, en] of Object.entries(related))
  if (query.includes(ko)) words.push(en);
plan.otherExports = current.components
  .filter(
    (c) =>
      !plan.candidates.some((p) => p.name === c.name) &&
      words.some((w) => c.name.toLowerCase().includes(w)),
  )
  .slice(0, 8);
if (values.snapshot) {
  mkdirSync(".pokit-ai", { recursive: true });
  plan.baseline = ".pokit-ai/design-" + randomUUID() + ".json";
  writeFileSync(plan.baseline, JSON.stringify(current), {
    mode: 0o600,
    flag: "wx",
  });
}
if (values.json) console.log(JSON.stringify(plan, null, 2));
else {
  console.log("POKIT · " + plan.decision);
  for (const c of plan.candidates) {
    console.log(
      "\n" +
        c.name +
        " · " +
        c.label +
        " (" +
        c.reason +
        ")\n" +
        c.statement +
        "\n" +
        c.source +
        "\n" +
        c.use +
        "\n" +
        c.behavior +
        "\n검증 → " +
        c.check +
        "\n" +
        c.story,
    );
    if (c.examples.length) console.log("사용 예 → " + c.examples.join(", "));
  }
  for (const note of plan.notes) console.log("\n" + note);
  for (const c of plan.otherExports)
    console.log("관련 구현 → " + c.name + " · " + c.file);
  if (plan.baseline)
    console.log(
      "\n작업 후 실행 → npm run design:review -- --baseline " + plan.baseline,
    );
}
