import { createHash } from "node:crypto";
import { dateIn } from "../model";
import { answer } from "./reports";
import { query } from "../sanity";
import { recorded, type Work } from "./model";

export type Audit = {
  result: "confirmed" | "partial" | "different" | "unknown";
  rule: string;
  facts: string[];
  links?: string[];
};
export const unknown = (reason: string): Audit => ({
  result: "unknown",
  rule: "검증 자료 확인",
  facts: [reason],
});
const hash = (data: unknown) =>
  createHash("sha256").update(JSON.stringify(data)).digest("hex");
const langs = ["", "En", "Ja", "ZhTW"];
const names = ["한국어", "영어", "일본어", "번체 중국어"];
type Article = Record<string, unknown> & { slug: string };
type Block = {
  style?: string;
  children?: { text?: string; marks?: string[] }[];
  markDefs?: { _key: string; href?: string }[];
  rows?: { cells: string[] }[];
};
const clean = (s: string) => s.replace(/\s+/g, " ").trim();
export function snapshot(articles: Article[]) {
  return Object.fromEntries(
    articles
      .filter((a) => /^daylight-[a-z0-9-]+$/.test(a.slug))
      .map((a) => [
        a.slug,
        langs.map((l) => {
          const body = (a["body" + l] ?? []) as Block[];
          const blocks = body
            .map((b) =>
              clean(
                b.children?.map((c) => c.text).join("") ??
                  b.rows?.flatMap((r) => r.cells).join(" ") ??
                  "",
              ),
            )
            .filter(Boolean);
          const lead = body.find(
            (b) =>
              (!b.style || b.style === "normal") &&
              b.children?.some((c) => c.text?.trim()),
          );
          const intro = clean(
            lead?.children?.map((c) => c.text).join("") ?? "",
          );
          const urls = body
            .flatMap(
              (b) =>
                b.markDefs?.flatMap((m) =>
                  m.href && b.children?.some((c) => c.marks?.includes(m._key))
                    ? [m.href]
                    : [],
                ) ?? [],
            )
            .filter((url) => /^(https?:\/\/|\/)/.test(url));
          const links = [...new Set(urls.map(hash))].sort();
          return {
            title: hash(
              ["title", "description", "seoTitle", "seoDescription"].map(
                (k) => a[k + l] ?? "",
              ),
            ),
            body: hash(blocks),
            lead: hash(intro),
            leadSize: intro.length,
            size: blocks.join(" ").length,
            links,
          };
        }),
      ]),
  );
}
export type Snapshot = ReturnType<typeof snapshot>;
export async function capture() {
  const fields = langs.flatMap((l) =>
    ["title", "description", "seoTitle", "seoDescription", "body"].map(
      (k) => k + l,
    ),
  );
  const rows = await query<Article[]>(
    '*[_type=="article" && slug.current match "daylight-*" && !(_id in path("drafts.**")) && defined(publishedAt) && dateTime(publishedAt)<=dateTime(now())]{"slug":slug.current,' +
      fields.join(",") +
      "}",
  );
  if (!rows.length) throw Error("No public guides");
  return snapshot(rows);
}
export function verifyGuide(
  tactic: "title" | "links" | "answer" | "measure" | "changes",
  work: Work,
  base: Snapshot,
  after: Snapshot,
): Audit {
  if (!recorded(work) || !work.guides.length)
    return unknown("당일 기록에 검증할 공개 가이드가 없어요.");
  const rule = {
    changes: "공개 가이드 변경 내역",
    title: "제목·설명 변경",
    links: "링크 대상 추가",
    answer: "첫 문단 변경",
    measure: "본문·링크 상태 점검",
  }[tactic];
  const facts: string[] = [],
    links: string[] = [];
  let matched = 0,
    changed = 0,
    missing = 0;
  for (const slug of new Set(work.guides)) {
    const old = base[slug],
      current = after[slug];
    if (!current) {
      missing++;
      continue;
    }
    links.push(slug);
    const edits: string[] = [];
    let hit = false;
    current.forEach((b, i) => {
      const a = old?.[i];
      if (!a && !b.size) return;
      const title = a?.title !== b.title,
        body = a?.body !== b.body,
        lead = a?.lead !== b.lead && b.leadSize > 0;
      const added = b.links.filter((l) => !a?.links.includes(l)).length;
      const removed = a?.links.filter((l) => !b.links.includes(l)).length ?? 0;
      const fields = [
        title && "제목·설명",
        body && "본문 " + (a?.size ?? 0) + "→" + b.size + "자",
        lead && "첫 문단",
        added > 0 && "링크 +" + added,
        removed > 0 && "링크 −" + removed,
      ].filter(Boolean);
      if (fields.length) edits.push(names[i] + " " + fields.join(", "));
      if (
        a &&
        b.size &&
        {
          title,
          answer: lead,
          links: added > 0,
          measure: b.links.length > 0,
          changes: fields.length > 0,
        }[tactic]
      )
        hit = true;
    });
    if (edits.length) changed++;
    if (hit) matched++;
    facts.push(
      "가이드 " +
        links.length +
        " · " +
        (!old ? "신규 공개 · " : "") +
        (edits.join(" / ") || "변경 없음"),
    );
  }
  if (missing) facts.push("공개 원문 미확인 " + missing + "편");
  const conflict = changed < (work.created ?? 0) + (work.updated ?? 0);
  if (conflict) facts.push("기록한 발행·보강 수보다 실제 변경이 적어요.");
  const result = !links.length
    ? "unknown"
    : conflict
      ? "different"
      : tactic === "changes"
        ? missing
          ? "partial"
          : "confirmed"
        : tactic === "measure"
          ? "partial"
          : matched === links.length && !missing
            ? "confirmed"
            : matched || changed || missing
              ? "partial"
              : "different";
  if (tactic === "measure")
    facts.push(
      "관찰 지시라 수정은 필수가 아니에요. 답변의 적합성이나 검토 여부는 자동으로 확정할 수 없어요.",
    );
  return { result, rule, facts, links };
}
function onDate(at: string, date: string) {
  return (
    Number.isFinite(Date.parse(at)) &&
    dateIn("Asia/Seoul", new Date(at)) === date
  );
}
type SearchRow = { key: string; impressions: number; clicks: number };
export function verifySeo(
  keyword: string | null,
  raw: { at: string; queries: SearchRow[]; pairs: SearchRow[] },
  date: string,
): Audit {
  if (!keyword || !onDate(raw.at, date))
    return unknown("검색어 또는 당일 수집 결과가 없어요.");
  const match = (key: string) =>
    clean(key).toLowerCase() === clean(keyword).toLowerCase();
  const row = raw.queries.find((r) => match(r.key));
  if (!row) return unknown("수집한 검색어 목록에 지정 검색어가 없어요.");
  const pairs = raw.pairs.filter((r) => {
    const [q, url] = r.key.split(" · ");
    return match(q) && url?.startsWith("https://www.pokitstory.com/");
  });
  const ctr = (r: SearchRow) =>
    r.impressions
      ? ((100 * r.clicks) / r.impressions).toFixed(2) + "%"
      : "미산출";
  const top = pairs.slice().sort((a, b) => b.impressions - a.impressions)[0];
  return {
    result: top && row.impressions > 0 ? "confirmed" : "partial",
    rule: "최다 노출 검색어와 유입 페이지 대조",
    facts: [
      "최다 노출 검색어 · 노출 " +
        row.impressions +
        "회 · 클릭 " +
        row.clicks +
        "회 · 클릭률 " +
        ctr(row),
      top
        ? "관련 페이지 " +
          pairs.length +
          "개 · 최다 노출 페이지 클릭률 " +
          ctr(top)
        : "유입 페이지 자료 부족",
    ],
  };
}
type ProbeRow = {
  question: string;
  status: string;
  daylightRecommendation: string;
  daylightOfficialSiteCitation: string;
  daylightAppStoreCitation: string;
};
export function verifyExtra(
  raw: { observedDate: string; updatedAt: string; rows: ProbeRow[] },
  date: string,
  questions: string[],
): Audit {
  if (
    raw.observedDate !== date ||
    !onDate(raw.updatedAt, date) ||
    new Set(questions).size !== 7 ||
    questions.length !== 7
  )
    return unknown("기준 질문 또는 당일 관찰 자료가 부족해요.");
  const rule = "고정 질문 7개와 추천·공식 사이트·스토어 인용 구분";
  if (
    raw.rows.length !== 7 ||
    raw.rows.some((r, i) => r.question.trim() !== questions[i].trim())
  )
    return {
      result: "different",
      rule,
      facts: ["기준 질문이나 순서가 달라졌어요."],
    };
  const rows = raw.rows.filter(
    (r) =>
      r.status === "측정 완료" && answer(r.daylightRecommendation) !== null,
  );
  const complete = rows.filter((r) =>
    [r.daylightOfficialSiteCitation, r.daylightAppStoreCitation].every((t) =>
      /^(없음|있음|인용 확인|미인용|인용 없음|확인)$/.test(t?.trim()),
    ),
  );
  return {
    result:
      complete.length === 7 ? "confirmed" : rows.length ? "partial" : "unknown",
    rule,
    facts: [
      "추천 응답 확인 " +
        rows.length +
        "/7 · 추천 " +
        rows.filter((r) => answer(r.daylightRecommendation)).length +
        "건",
      "두 인용 항목 모두 기록 " + complete.length + "/7",
    ],
  };
}
