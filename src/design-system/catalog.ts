// Keep these descriptions aligned with the actual editorial components in src/components.
export const catalog = {
  PillButton: [
    "공통 버튼",
    "작성, 제출, 공유처럼 동작을 실행할 때 사용합니다. 이동에는 같은 스타일의 PillLink를 사용합니다.",
    "pill-button",
  ],
  ArticleCard: [
    "글 카드",
    "표지와 제목을 묶어 글 상세로 연결합니다. 글 링크와 별도의 버튼은 추가 구현이 필요합니다.",
    "article-card",
  ],
  ArticleArchiveListItem: [
    "글 목록 행",
    "분류, 발행일과 글 요약을 보여 줍니다. 좁은 화면에서는 표지를 아래로 옮깁니다.",
    "article-archive-list-item",
  ],
  SectionHeading: [
    "섹션 제목",
    "제목 위에 구분선을 두고 선택적으로 전체 보기 링크를 붙입니다.",
    "section-heading",
  ],
  ArticlesArchiveSearch: [
    "검색창",
    "검색어를 입력해 글 목록으로 이동합니다. 선택한 분류와 정렬 기준을 유지합니다.",
    "articles-archive-search",
  ],
  ArticlePagination: [
    "페이지 이동",
    "현재 페이지를 강조하고 검색어와 분류를 유지하며 이전·다음 페이지로 이동합니다.",
    "article-pagination",
  ],
  RelatedArticles: [
    "관련 글 모음",
    "현재 글과 연관된 글을 카드로 묶고 더보기 링크를 제공합니다.",
    "related-articles",
  ],
  WellnessNewsDigest: [
    "주간 브리핑",
    "발행 주차에 맞춰 요약과 출처를 표시하고, 홈에서는 일부 항목만 보여 줄 수 있습니다.",
    "wellness-news-digest",
  ],
} as const;

export const tokens = {
  "기본 글자": "ink",
  강조: "indigo",
  포인트: "brand",
  바탕: "paper",
};
