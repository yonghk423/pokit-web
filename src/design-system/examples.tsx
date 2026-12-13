import type { ReactNode } from "react";
import { ArticleArchiveListItem } from "@/components/article-archive-list-item";
import { ArticleCard } from "@/components/article-card";
import { ArticlePagination } from "@/components/article-pagination";
import { ArticlesArchiveSearch } from "@/components/articles-archive-search";
import { PillButton } from "@/components/pill-button";
import { RelatedArticles } from "@/components/related-articles";
import { SectionHeading } from "@/components/section-heading";
import { WellnessNewsDigest } from "@/components/wellness-news-digest";
import type { CategoryLabels } from "@/i18n/category-labels";
import messages from "@/i18n/messages/ko/archive.json";
import type { ArticleCardData } from "@/sanity/types";
import { catalog } from "./catalog";

const article: ArticleCardData = {
  slug: "sample-article",
  title: "하루에 읽을 글 한 편 정하기",
  description: "읽을 글을 고르고 시간을 정하는 방법을 소개합니다.",
  category: "Routine",
  imageAlt: "",
  publishedAt: "2026-12-13",
};
const categoryLabels: CategoryLabels = {
  Weekly: "이번 주",
  Routine: "루틴",
  Commute: "이동·휴식",
  Space: "공간",
  Sleep: "하루 마무리",
  Wellness: "웰니스",
  design: "공간",
};
const articleProps = { article, locale: "ko", categoryLabels } as const;
const archiveProps = { locale: "ko", messages } as const;
const archiveHref = "/ko/articles";

export const examples = {
  PillButton: () => (
    <div className="flex flex-wrap gap-4">
      <PillButton>기획서 생성</PillButton>
      <PillButton disabled>제출 대기</PillButton>
    </div>
  ),
  ArticleCard: () => (
    <div className="max-w-sm">
      <ArticleCard {...articleProps} hideImage />
    </div>
  ),
  ArticleArchiveListItem: () => (
    <ul className="max-w-2xl">
      <ArticleArchiveListItem {...articleProps} />
    </ul>
  ),
  SectionHeading: () => (
    <SectionHeading
      kicker="ARCHIVE"
      title="최근 발행 글"
      viewAllHref={archiveHref}
    />
  ),
  ArticlesArchiveSearch: () => (
    <ArticlesArchiveSearch {...archiveProps} q="독서" />
  ),
  ArticlePagination: () => (
    <ArticlePagination {...archiveProps} page={2} totalPages={4} q="독서" />
  ),
  RelatedArticles: () => (
    <RelatedArticles
      related={{ articles: [article], label: "루틴", viewAllHref: archiveHref }}
      locale="ko"
      categoryLabels={categoryLabels}
      heading="관련 글"
      viewMoreLabel="모두 보기"
    />
  ),
  WellnessNewsDigest: () => (
    <WellnessNewsDigest
      digest={{
        weekOf: "2026-12-13",
        title: "이번 주 브리핑",
        items: [
          {
            headline: "발행한 글 요약",
            summary: "한 주 동안 발행한 글을 한곳에서 확인할 수 있습니다.",
            sourceName: "POKIT",
            sourceUrl: archiveHref,
          },
        ],
      }}
      locale="ko"
      kicker="BRIEFING"
      sourceLabel="출처"
      readSourceLabel="원문 보기"
    />
  ),
} satisfies Record<keyof typeof catalog, () => ReactNode>;
