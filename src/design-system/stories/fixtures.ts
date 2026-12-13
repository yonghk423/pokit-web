import type { CategoryLabels } from "@/i18n/category-labels";
import messages from "@/i18n/messages/ko/archive.json";
import type { ArticleCardData, WellnessDigestData } from "@/sanity/types";

export const archiveHref = "/ko/articles";
export const archive = { locale: "ko", messages } as const;

export const categoryLabels: CategoryLabels = {
  Weekly: "이번 주",
  Routine: "루틴",
  Commute: "이동·휴식",
  Space: "공간",
  Sleep: "하루 마무리",
  Wellness: "웰니스",
  design: "공간",
};

export const articles: ArticleCardData[] = [
  {
    slug: "reading-routine",
    title: "하루에 읽을 글 한 편 정하기",
    description: "읽을 글을 고르고 시간을 정하는 방법을 소개합니다.",
    category: "Routine",
    imageAlt: "책상 위에 펼쳐 놓은 책",
    coverImage: {
      asset: {
        _ref: "image-5c714fb61380e2c821cdad6730fa8d663dd05f1b-1600x2400-jpg",
      },
    },
    publishedAt: "2026-12-13",
  },
  {
    slug: "reading-place",
    title: "읽던 글을 이어 보기 좋은 장소 정하기",
    description: "장소와 시간을 미리 정해 두고 읽기를 이어 갑니다.",
    category: "Space",
    imageAlt: "",
    publishedAt: "2026-12-12",
  },
  {
    slug: "weekly-writing",
    title: "이번 주에 읽은 글을 모아 보기",
    category: "Weekly",
    imageAlt: "",
    publishedAt: "2026-12-10",
  },
];

export const digest: WellnessDigestData = {
  weekOf: "2026-12-13",
  title: "이번 주 브리핑",
  intro: "발행한 글과 출처를 확인할 수 있습니다.",
  editorNote: "요약을 확인하고 출처 링크에서 본문을 읽을 수 있습니다.",
  items: articles.map((article) => ({
    headline: article.title,
    summary: article.description ?? "이번 주에 읽을 글을 살펴봅니다.",
    sourceName: "POKIT",
    sourceUrl: archiveHref,
  })),
  relatedArticles: articles,
};
