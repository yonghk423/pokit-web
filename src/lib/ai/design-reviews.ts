import { createHash } from "node:crypto";
import { z } from "zod";

const repository = "yonghk423/pokit-web";
const github = "https://api.github.com/repos/" + repository;
const pull = z.object({
  number: z.number().int().positive(),
  created_at: z.iso.datetime(),
  merged_at: z.iso.datetime().nullable(),
  head: z.object({ sha: z.string().regex(/^[0-9a-f]{40}$/) }),
});
const comment = z.object({
  id: z.number().int().positive(),
  user: z.object({
    login: z.literal("github-actions[bot]"),
    type: z.literal("Bot"),
  }),
  issue_url: z.string(),
  body: z.string(),
  created_at: z.iso.datetime(),
});
export type DesignReview = {
  number: number;
  sha: string;
  url: string;
  errors: number;
  warnings: number;
  reused: number;
  resolved: number;
  firstReviewSeconds: number;
  mergeSeconds: number | null;
};

async function readGithub(path: string, live: boolean): Promise<unknown> {
  const response = await fetch(github + path, {
    headers: {
      Accept: "application/vnd.github+json",
      "User-Agent": "POKIT-design-review",
    },
    redirect: "error",
    ...(live ? { cache: "no-store" as const } : { next: { revalidate: 1200 } }),
    signal: AbortSignal.timeout(4500),
  });
  if (!response.ok) throw Error("GitHub API unavailable");
  return response.json();
}

// Only accept the structured summary for the exact PR revision. Never forward PR text.
export function parseReviews(
  pulls: unknown,
  comments: unknown,
): DesignReview[] {
  const results: DesignReview[] = [];
  const records = z
    .array(z.unknown())
    .parse(comments)
    .flatMap((value) => {
      const parsed = comment.safeParse(value);
      return parsed.success ? [parsed.data] : [];
    });
  for (const value of z.array(z.unknown()).parse(pulls)) {
    const p = pull.safeParse(value);
    if (!p.success) continue;
    const pr = p.data;
    for (const record of records) {
      if (record.issue_url !== github + "/issues/" + pr.number) continue;
      const match = record.body.match(
        /^<!-- pokit-design:v1 ([a-f0-9]{40}) (\d{1,6}) (\d{1,6}) (\d{1,6}) (\d{1,6}) -->\r?\n/,
      );
      if (!match || match[1] !== pr.head.sha) continue;
      const elapsed = (iso: string) =>
        Math.max(0, (Date.parse(iso) - Date.parse(pr.created_at)) / 1000);
      results.push({
        number: pr.number,
        sha: pr.head.sha,
        url: `https://github.com/${repository}/pull/${pr.number}#issuecomment-${record.id}`,
        errors: Number(match[2]),
        warnings: Number(match[3]),
        reused: Number(match[4]),
        resolved: Number(match[5]),
        firstReviewSeconds: elapsed(record.created_at),
        mergeSeconds: pr.merged_at ? elapsed(pr.merged_at) : null,
      });
      break;
    }
  }
  return results;
}

export async function recentDesignReviews(live = false) {
  const [pulls, comments] = await Promise.all([
    readGithub(
      "/pulls?state=all&sort=updated&direction=desc&per_page=30",
      live,
    ),
    readGithub(
      "/issues/comments?sort=updated&direction=desc&per_page=100",
      live,
    ),
  ]);
  return parseReviews(pulls, comments).slice(0, 5);
}

export async function humanReviews(number: number) {
  const data = await readGithub(`/pulls/${number}/reviews?per_page=100`, false);
  return z
    .array(
      z.object({
        user: z.object({ type: z.string() }).nullable(),
        submitted_at: z.string().nullish(),
      }),
    )
    .parse(data)
    .filter((review) => review.user?.type === "User" && review.submitted_at)
    .length;
}

export function designNotification(review: DesignReview, test: boolean) {
  // A stable UUID per PR revision makes double clicks and retries safe with on_conflict=id.
  const hash = createHash("sha256")
    .update(`pokit-design:${review.number}:${review.sha}`)
    .digest("hex");
  const id = `${hash.slice(0, 8)}-${hash.slice(8, 12)}-8${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
  return {
    id,
    kind: "feedback" as const,
    mode: "shared" as const,
    review_target: "design-pr-" + review.number,
    role: "POKIT",
    share_suggestion: true,
    created_at: new Date().toISOString(),
    comment: [
      `${test ? "[전송 테스트] " : ""}POKIT 디자인 리뷰 · PR #${review.number} · ${review.sha.slice(0, 10)}`,
      `새 오류 ${review.errors}건 · 검토 후보 ${review.warnings}건 · 새 재사용 위치 ${review.reused}곳 · 해소 ${review.resolved}건`,
      review.url,
    ].join("\n"),
  };
}
