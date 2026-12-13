export const features = [
  {
    id: "search",
    title: "매거진 검색",
    url: "/ko/articles",
    component: "ArticlesArchiveSearch",
    story: "archive-search",
    summary: "검색어로 글을 찾고 분류와 정렬 조건을 조합합니다.",
    task: "관심 있는 단어를 검색한 뒤 정렬 순서를 바꿔 보세요. 검색어가 유지되고 결과를 쉽게 구분할 수 있나요?",
  },
  {
    id: "archive",
    title: "글 목록 탐색",
    url: "/ko/articles",
    component: "ArticleArchiveListItem",
    story: "archive-list-item",
    summary: "글의 분류와 발행일, 요약을 비교하고 원문을 엽니다.",
    task: "목록에서 읽고 싶은 글을 골라 열어 보세요. 제목과 요약만으로 내용을 예상할 수 있나요?",
  },
  {
    id: "briefing",
    title: "주간 브리핑",
    url: "/ko/briefing",
    component: "WellnessNewsDigest",
    story: "weekly-brief",
    summary: "주차별 주요 소식을 읽고 요약과 출처를 확인합니다.",
    task: "이번 주 소식을 읽고 출처를 찾아보세요. 발행 시점과 정보의 출처가 분명한가요?",
  },
  {
    id: "home",
    title: "홈 추천 글",
    url: "/ko",
    component: "ArticleCard",
    story: "article-card",
    summary: "홈에서 표지와 제목을 살펴보고 관심 있는 글을 엽니다.",
    task: "표지를 보고 글을 하나 골라 보세요. 클릭할 수 있는 영역이 명확하고 예상한 글로 이동하나요?",
  },
] as const;
export const statuses = {
  received: "접수",
  reviewing: "검토 중",
  resolved: "처리 완료",
} as const;
export type Status = keyof typeof statuses;
export function reviewName(target: string) {
  for (const f of features) {
    if (target === f.id) return f.title + " · 기능";
    if (target === f.id + "-design") return f.title + " · 디자인";
  }
  if (/^brief-[a-f0-9]{24}$/.test(target))
    return "기획서 · " + target.slice(6, 16);
}
