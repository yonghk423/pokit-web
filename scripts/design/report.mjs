import { metrics, rules } from "./audit.mjs";
import { references } from "../../src/design-system/references.ts";
import { tokenImpact, isSearchColor } from "../../src/design-system/impact.ts";
import { referenceFor, storyPath } from "../../src/design-system/reuse.ts";

const site = "https://www.pokitstory.com";
const design = site + "/ko/ai-infra/design-system";
const code = (value) =>
  "`" +
  String(value)
    .replace(/[`\r\n<>@]/g, " ")
    .slice(0, 180) +
  "`";
const signature = (item) =>
  JSON.stringify([item.file, item.name, item.rule, item.value]);
function added(before, after) {
  const counts = new Map();
  for (const item of before)
    counts.set(signature(item), (counts.get(signature(item)) ?? 0) + 1);
  return after.filter((item) => {
    const key = signature(item);
    if (!counts.get(key)) return true;
    counts.set(key, counts.get(key) - 1);
    return false;
  });
}
export function compare(base, current) {
  if (base.version !== 1) throw Error("Unsupported design baseline");
  const issues = added(base.issues, current.issues);
  for (const prior of base.contrasts) {
    if (!current.contrasts.some((pair) => pair.element === prior.element))
      issues.push({
        file: "src/app/globals.css",
        line: 1,
        level: "error",
        value: prior.element,
        rule: "missing",
      });
  }
  const reused = added(base.uses, current.uses);
  const tokens = [
    ...new Set([...Object.keys(base.tokens), ...Object.keys(current.tokens)]),
  ]
    .filter((name) => base.tokens[name]?.value !== current.tokens[name]?.value)
    .map((name) => {
      const color = name.startsWith("color-") ? name.slice(6) : null;
      return {
        name,
        color,
        before: base.tokens[name]?.value,
        after: current.tokens[name]?.value,
        impact: color ? tokenImpact(color).map((item) => item.id) : [],
      };
    });
  const changed = Object.keys(references).filter((id) => {
    const file = "src/components/" + references[id].file + ".tsx";
    return base.hashes[file] !== current.hashes[file];
  });
  const affected = [
    ...new Set([
      ...changed,
      ...reused.map((i) => i.name),
      ...tokens.flatMap((t) => t.impact),
    ]),
  ];
  return {
    before: metrics(base),
    after: metrics(current),
    issues,
    reused,
    changed,
    affected,
    tokens,
    resolved: added(current.issues, base.issues).length,
    contrasts: current.contrasts.map((c) => ({
      ...c,
      before: base.contrasts.find((p) => p.element === c.element)?.ratio,
    })),
    errors: issues.filter((i) => i.level === "error").length,
    warnings: issues.filter((i) => i.level === "warning").length,
  };
}

export function markdown(report, sha) {
  const {
    issues,
    before,
    after,
    tokens,
    reused,
    contrasts,
    affected,
    errors,
    warnings,
  } = report;
  const lines = [
    "## POKIT 디자인 리뷰 · " +
      (errors ? "수정 필요" : warnings ? "검토 후보 있음" : "새 오류 없음"),
    "신규 오류 **" +
      errors +
      "** · 검토 후보 **" +
      warnings +
      "** · 해소 **" +
      report.resolved +
      "** · 새 재사용 위치 **" +
      reused.length +
      "**",
    "",
    "| 코드 지표 | 변경 전 | 변경 후 |",
    "| --- | ---: | ---: |",
    ...[
      ["등록 컴포넌트 사용", "instances"],
      ["사용 파일", "files"],
      ["중복 후보", "duplicates"],
      ["색상 직접 입력", "colors"],
      ["명암비 미달", "contrastFailures"],
    ].map(
      ([label, key]) =>
        "| " + label + " | " + before[key] + " | " + after[key] + " |",
    ),
  ];
  if (issues.length) {
    lines.push("", "### 수정 및 확인");
    for (const issue of [...issues]
      .sort((a, b) => a.level.localeCompare(b.level))
      .slice(0, 20)) {
      const { level, file, line, value, rule } = issue;
      lines.push(
        "- " +
          (level === "error" ? "**오류**" : "권장") +
          " " +
          code(file + ":" + line) +
          " · " +
          code(value) +
          " " +
          rules[rule] +
          (issue.suggestion ? " 같은 값의 토큰 " + code(issue.suggestion) : ""),
      );
    }
    if (issues.length > 20)
      lines.push("전체 항목은 Actions의 JSON 보고서를 확인하세요.");
  }
  if (tokens.length) {
    lines.push("", "### 토큰 변경");
    for (const { name, color, before, after, impact } of tokens.slice(0, 20)) {
      const hex = /^#[a-f0-9]{6}$/i.test(after) ? after.slice(1) : null;
      const params =
        color && hex
          ? "?token=" +
            encodeURIComponent(color) +
            (isSearchColor(color) ? "&hex=" + hex : "")
          : "";
      const links = params
        ? " · [영향 보기](" +
          design +
          params +
          ")" +
          (isSearchColor(color)
            ? " · [검색 시안](" + site + "/ko/ai-infra/review" + params + ")"
            : "")
        : "";
      lines.push(
        "- " +
          code(name) +
          " " +
          code(before ?? "추가") +
          " → " +
          code(after ?? "삭제") +
          (impact.length ? " · " + impact.map(code).join(", ") : "") +
          links,
      );
    }
    lines.push(
      "단일 색상 시안은 운영 화면 기준입니다. 아래 명암비는 모든 변경을 함께 반영합니다.",
    );
  }
  if (reused.length)
    lines.push(
      "",
      "### 새로 사용한 컴포넌트",
      ...reused
        .slice(0, 12)
        .map((u) => "- " + code(u.name) + " · " + code(u.file + ":" + u.line)),
    );
  lines.push(
    "",
    "### 명암비 점검",
    contrasts
      .map(
        (c) =>
          c.element +
          " " +
          (c.before != null && c.before !== c.ratio
            ? c.before.toFixed(2) + " → "
            : "") +
          c.ratio.toFixed(2) +
          ":1" +
          (c.ratio < 4.5 ? " (미달)" : ""),
      )
      .join(" · ") || "측정 가능한 조합 없음",
  );
  if (affected.length) {
    lines.push("", "### Storybook 확인 항목");
    for (const id of affected) {
      const ref = referenceFor(id);
      lines.push(
        "- [" + id + "](" + site + storyPath(ref.id) + ") · " + ref.check,
      );
    }
  }
  lines.push(
    "",
    "[사용 현황](" +
      design +
      "#adoption) · [관리자 Slack 전송 승인](" +
      site +
      "/ko/ai-infra/admin#design-review) · 브라우저 접근성 결과는 Storybook 검사에서 확인하세요.",
  );
  if (sha) {
    if (!/^[a-f0-9]{40}$/.test(sha)) throw Error("Invalid PR head");
    lines.unshift(
      "<!-- pokit-design:v1 " +
        [sha, errors, warnings, reused.length, report.resolved].join(" ") +
        " -->",
    );
    lines.push("검토 커밋 " + code(sha.slice(0, 10)));
  }
  return lines.join("\n") + "\n";
}
