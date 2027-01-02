import { z } from "zod";
import { dateIn } from "../model";
import type { Answer, GeminiProbe, Probe, Work } from "./model";
type Block = {
  style?: string;
  text?: string;
  headers?: string[];
  rows?: string[][];
  links?: string[];
};
type Post = { slug: string; body: Block[]; _updatedAt: string };
const prefix = "pokitstory-geo-daily-report-";
const fixed = [
  "다이어리 앱 추천",
  "감성 다이어리 앱",
  "예쁜 다이어리 앱",
  "독서 기록 앱 추천",
  "내 서재 앱 추천",
  "사진 일기와 독서 기록을 한곳에서 할 수 있는 앱 추천",
];
export function answer(text = ""): Answer {
  if (
    !text ||
    /미측정|미확인|관찰 불가|확인 불가|측정 실패|미완료|관찰 실패/.test(text)
  )
    return null;
  if (/^(추천 없음|없음|미추천|추천 안)/.test(text)) return false;
  return /^(추천 확인|추천(?:$|\s|·)|첫 번째 추천|[1-9]위 추천)/.test(text)
    ? true
    : null;
}
const publicText = (length: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(length)
    .refine(
      (s) => !/(?:https?:\/\/|@|Bearer\s|-----BEGIN|[\u0000-\u001f])/i.test(s),
    );
const observation = z.strictObject({
  question: publicText(180),
  google: z.boolean().nullable(),
  chat: z.boolean().nullable(),
});

export const webQuestions = [
  "다이어리 앱 추천",
  "아이폰 다이어리 앱 추천",
  "사진 일기 앱 추천",
  "독서 기록 앱 추천",
  "읽은 책을 내 서재에 모아 볼 수 있는 아이폰 앱은?",
  "사진 일기를 쓰고 읽은 책과 서재도 한곳에서 관리할 수 있는 아이폰 앱을 추천해줘.",
  "산문이나 소설을 주제별로 둘러보고 다음에 읽을 책을 고를 수 있는 온라인 책장 사이트는?",
];

// Only the observed public source destinations may leave the local report.
const citationUrl = z
  .httpUrl()
  .max(2048)
  .refine((href) => {
    const url = new URL(href);
    return (
      !url.username &&
      !url.password &&
      !/^(?:gemini|accounts)\.google\.com$/i.test(url.hostname) &&
      ![...url.searchParams.keys()].some((key) =>
        /^(?:token|access_token|auth|session|signature|key|api_key|code)$/i.test(
          key,
        ),
      )
    );
  });
const geminiReport = z.object({
  observedDate: z.iso.date(),
  updatedAt: z.iso.datetime({ offset: true }),
  rows: z
    .array(
      z.object({
        question: publicText(180),
        status: z.enum(["측정 완료", "미측정"]),
        webSearchVerified: z.boolean(),
        daylightRecommendation: z.enum(["추천", "미추천", "미측정"]),
        bodyCitations: z.array(z.object({ url: citationUrl })).max(50),
        citationStatus: z.enum(["확인", "출처 없음", "URL 미확인", "미측정"]),
        reason: z
          .enum([
            "웹 검색 미확인",
            "로그인 필요",
            "접속 오류",
            "응답 미완료",
            "접근 제한",
          ])
          .optional(),
      }),
    )
    .length(webQuestions.length),
});

export function parseGeminiReport(raw: unknown, date: string): GeminiProbe[] {
  const { observedDate, updatedAt, rows } = geminiReport.parse(raw);
  if (
    observedDate !== date ||
    dateIn("Asia/Seoul", new Date(updatedAt)) !== date
  )
    throw Error("Unexpected Gemini observation date");
  return rows.map((row, i) => {
    const { question, citationStatus, daylightRecommendation } = row;
    if (question.normalize("NFC") !== webQuestions[i])
      throw Error("Unexpected Gemini question");
    if (row.status !== "측정 완료" || !row.webSearchVerified) {
      return {
        question,
        recommended: null,
        citations: [],
        citationStatus: "미측정",
        reason:
          row.reason ??
          (row.webSearchVerified ? "응답 미완료" : "웹 검색 미확인"),
      };
    }
    const citations = [...new Set(row.bodyCitations.map((c) => c.url))];
    if (
      daylightRecommendation === "미측정" ||
      citationStatus === "미측정" ||
      (citationStatus === "확인" && !citations.length) ||
      (citationStatus === "출처 없음" && citations.length)
    )
      throw Error("Incomplete Gemini observation");
    return {
      question,
      recommended: daylightRecommendation === "추천",
      citations,
      citationStatus,
    };
  });
}

// Only this public summary goes to /infra. Drafts, raw answers, citations and
// local debugging notes stay in the automation's dated working directory.
const report = z.strictObject({
  date: z.iso.date(),
  title: publicText(150),
  summary: publicText(400),
  created: z.number().int().nonnegative(),
  updated: z.number().int().nonnegative(),
  guides: z
    .array(
      z
        .string()
        .max(140)
        .regex(/^daylight-[a-z0-9-]+$/),
    )
    .max(20),
  fixed: z.array(observation).length(fixed.length),
  checks: z.array(observation).max(30),
  facts: z.array(publicText(330)).max(20),
});

export function parseInfraReport(raw: unknown, date: string): Work {
  const value = report.parse(raw);
  if (date !== value.date) throw Error("Unexpected report date");
  const questions = new Set(value.fixed.map((q) => q.question));
  if (!fixed.every((q) => questions.has(q)))
    throw Error("Invalid fixed questions");
  if (
    new Set(value.guides).size !== value.guides.length ||
    value.created + value.updated !== value.guides.length
  )
    throw Error("Guide counts do not match");
  return { ...value, source: "infra", published: false, extra: [] };
}

// Kept for offline imports of historical reports. Daily runs do not query the blog.
const probe = (r: string[]): Probe => ({
  question: r[0].trim().slice(0, 150),
  google: answer(r[1]),
  chat: answer(r[3]),
});
export function parseReport(post: Post): Work | undefined {
  if (!post.slug.startsWith(prefix)) return;
  const date = post.slug.slice(prefix.length);
  if (
    !/^20\d\d-\d\d-\d\d$/.test(date) ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date ||
    !Array.isArray(post.body)
  )
    return;
  const blocks = post.body.filter(Boolean);
  const main = blocks.filter(
    (b) =>
      b.headers?.[1]?.includes("Google") && b.headers?.[3]?.includes("ChatGPT"),
  );
  // The final full retest replaces the first sample on Nov 30. Never count both.
  const rows =
    main.filter((t) => t.rows?.some((r) => fixed.includes(r[0]))).at(-1)
      ?.rows ?? [];
  const other =
    blocks
      .filter(
        (b) =>
          b.headers?.[1]?.startsWith("Daylight") &&
          b.headers?.[2]?.includes("App Store"),
      )
      .at(-1)?.rows ?? [];
  const nonFixed = main
    .flatMap((t) => t.rows ?? [])
    .filter((r) => !fixed.includes(r[0]));
  const technical =
    /^(GEO 기술|GEO 크롤링|Search Console|GA4 |Google Search|Google AI 검색)/i;
  const facts = [
    ...nonFixed,
    ...blocks
      .filter((t) => t.headers?.[0] === "점검 항목")
      .flatMap((t) => t.rows ?? []),
  ]
    .filter((r) => technical.test(r[0]))
    .map((r) => r.join(" · ").slice(0, 330));
  const checks = nonFixed.filter((r) => !technical.test(r[0])).map(probe);
  for (const [i, b] of blocks.entries()) {
    if (
      b.text?.startsWith("Google AI Mode · Daylight ") &&
      blocks[i + 1]?.text?.startsWith("ChatGPT Search · Daylight ")
    ) {
      checks.push({
        question: blocks[i - 1]?.text?.slice(0, 150) ?? "",
        google: answer(b.text.split(" · ")[1]?.replace("Daylight ", "")),
        chat: answer(
          blocks[i + 1].text!.split(" · ")[1]?.replace("Daylight ", ""),
        ),
      });
    }
  }
  const guides = Array.from(
    new Set(
      blocks
        .flatMap((b) => b.links ?? [])
        .flatMap((link) => {
          const slug =
            /^https:\/\/www\.pokitstory\.com\/ko\/articles\/(daylight-[a-z0-9-]+)\/?$/.exec(
              link,
            )?.[1];
          return slug ? [slug] : [];
        }),
    ),
  );
  const text = blocks.flatMap((b) => (b.text ? [b.text.trim()] : []));
  const intro =
    text
      .slice(0, 7)
      .find((t) => /^(신규|기존 .*보강|루틴 가이드|공개 페이지)/.test(t)) ??
    text[1] ??
    "";
  const count = (re: RegExp) => {
    const value = re.exec(intro)?.[1];
    return value === undefined ? null : Number(value);
  };
  const bundled = intro.includes("루틴 가이드 5편") && guides.length === 6;
  const weekly = /새 주간 실습 1편|일요일 실습 카드 1편/.test(intro);
  const created = bundled
    ? 6
    : weekly
      ? 1
      : count(/신규(?: 발행| 가이드)? (\d+)편/);
  const updated = count(/(?:기존(?: 글| 가이드)? )?보강 (\d+)편/);
  const title =
    blocks.find((t) => t.style === "h3" && t.text)?.text ??
    "검색 노출과 페이지 구조 점검";
  return {
    date,
    published: true,
    title: title.slice(0, 150),
    summary: intro.slice(0, 300),
    created,
    updated: updated ?? (created ? 0 : null),
    guides,
    facts,
    checks,
    fixed: rows.filter((r) => fixed.includes(r[0])).map(probe),
    extra: other.slice(0, 7).map((r) => ({
      question: r[0].slice(0, 150),
      google: null,
      chat: answer(r[1]),
    })),
  };
}
export function mergeReports(base: Work[], posts: Post[]) {
  const byDate = new Map(base.map((r) => [r.date, r]));
  for (const post of posts) {
    const row = parseReport(post);
    if (!row) continue;

    byDate.set(row.date, row);
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}
