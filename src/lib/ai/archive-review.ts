import { z } from "zod";
import { site } from "@/config/site";
import { articlesArchiveHref } from "@/sanity/lib/articles";
import { uiPinPath } from "./ui-pin";
import { proposalParams, type Proposal } from "@/design-system/impact";

const scenarios = {
  empty_query: {
    query: "",
    checks: [
      "The search field starts empty and the reset link is absent.",
      "Tab to the search field and check that the focus outline is visible.",
    ],
  },
  filtered_search: {
    query: "독서",
    checks: [
      "The search field starts with 독서 and the reset link is available.",
      "Submit a different term with Enter. Routine and oldest-first stay selected and the page returns to the first page.",
      "Reset the search. The query clears and the category and sort stay selected.",
    ],
  },
  special_characters: {
    query: "POKIT & 검색 + 2026",
    checks: [
      "The search field shows POKIT & 검색 + 2026, including the literal ampersand and plus sign.",
      "Submit with Enter and verify that the characters are still present in the field and are preserved as one query value.",
      "If there are no matches, verify that the no-results message and reset control are visible.",
    ],
  },
} as const;

export const archiveReviewSchema = z.strictObject({
  scenario: z
    .enum(["empty_query", "filtered_search", "special_characters"])
    .describe("Published search state to reproduce."),
  viewportWidth: z
    .number()
    .int()
    .min(320)
    .max(1920)
    .describe("Width of the review preview in CSS pixels."),
});

export type ArchiveReview = z.infer<typeof archiveReviewSchema>;

export function archiveReviewTargets(
  { scenario, viewportWidth }: ArchiveReview,
  proposal: Proposal | null = null,
) {
  const { query } = scenarios[scenario];
  const filtered = scenario !== "empty_query";
  const category = filtered ? "Routine" : undefined;
  const sort = filtered ? "oldest" : "newest";
  const live = new URL(
    articlesArchiveHref("ko", 1, category, query, undefined, sort),
    site.siteUrl,
  );
  const story = "pokit-archive--browse";
  const anchor = {
    anchorId: "archive-search-input",
    tag: "input",
    label: "매거진 검색창",
    width: viewportWidth,
    state: live.search.slice(1),
  } as const;

  const storyParams = new URLSearchParams({
    id: story,
    viewMode: "story",
    pinState: anchor.state,
  });
  return {
    startingState: { query, category: category ?? null, sort, page: 1 },
    proposal,
    comparisonPath:
      `/ko/ai-infra/review?scenario=${scenario}&width=${viewportWidth}` +
      (proposal ? "&" + proposalParams(proposal) : ""),
    live: {
      src: live.pathname + live.search,
      feedback: uiPinPath({ ...anchor, page: live.pathname }),
    },
    storybook: {
      src: "/storybook/iframe.html?" + storyParams,
      feedback: uiPinPath({ ...anchor, story, preview: proposal ?? undefined }),
    },
  };
}

export function openArchiveReview(input: ArchiveReview) {
  const targets = archiveReviewTargets(input);
  return {
    ...input,
    language: "ko",
    componentId: "ArticlesArchiveSearch",
    startingState: targets.startingState,
    comparisonUrl: site.siteUrl + targets.comparisonPath,
    liveReviewUrl: site.siteUrl + targets.live.feedback,
    storybookReviewUrl: site.siteUrl + targets.storybook.feedback,
    checks: scenarios[input.scenario].checks,
    reviewNote:
      "Open the comparison to measure both search forms in the browser. The live archive uses published content and Storybook uses sample articles. Counts may differ. The two pinned links open the original state for optional feedback.",
  };
}
