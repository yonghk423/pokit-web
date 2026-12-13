export const features = [
  {
    id: "search",
    title: "매거진 검색",
    component: "ArticlesArchiveSearch",
    story: "archive-search",
    summary: "검색어로 글을 찾고 분류와 정렬 조건을 조합합니다.",
  },
  {
    id: "archive",
    title: "글 목록 탐색",
    component: "ArticleArchiveListItem",
    story: "archive-list-item",
    summary: "글의 분류와 발행일, 요약을 비교하고 원문을 엽니다.",
  },
  {
    id: "briefing",
    title: "주간 브리핑",
    component: "WellnessNewsDigest",
    story: "weekly-brief",
    summary: "주차별 주요 소식을 읽고 요약과 출처를 확인합니다.",
  },
  {
    id: "home",
    title: "홈 추천 글",
    component: "ArticleCard",
    story: "article-card",
    summary: "홈에서 표지와 제목을 살펴보고 관심 있는 글을 엽니다.",
  },
] as const;
export const statuses = {
  received: "접수",
  reviewing: "검토 중",
  resolved: "처리 완료",
} as const;
export type Status = keyof typeof statuses;
export function reviewName(target: string) {
  if (target === "ui-review") return "Storybook UI 개선";
  if(target==="general")return "기타·새 기능";
  for (const f of features) {
    if (target === f.id) return f.title + " · 기능";
    if (target === f.id + "-design") return f.title + " · 디자인";
  }
  if (/^brief-[a-f0-9]{24}$/.test(target))
    return "기획서 · " + target.slice(6, 16);
}
