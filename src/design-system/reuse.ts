import { references } from "./references";

const intents: Record<string, string[]> = {
  PillButton: [
    "저장",
    "제출",
    "동작",
    "확인 버튼",
    "공유",
    "버튼",
    "button",
    "save",
    "submit",
    "action",
  ],
  PillLink: [
    "이동 버튼",
    "이동하는 버튼",
    "바로가기",
    "더보기",
    "모두 보기",
    "전체 보기",
    "링크",
    "link",
    "navigate",
    "view all",
  ],
  ArticlesArchiveSearch: ["검색", "검색창", "search"],
  SiteHeaderNav: ["헤더", "상단 메뉴", "header", "navigation bar"],
  LanguageSwitcher: ["언어", "다국어 전환", "language", "locale"],
  ArticlesArchiveSections: [
    "분류",
    "카테고리",
    "필터 탭",
    "categories",
    "category",
    "tabs",
  ],
  ArticlePagination: [
    "페이지네이션",
    "페이징",
    "페이지 이동",
    "다음 페이지",
    "pagination",
  ],
  SiteFooter: ["푸터", "하단 메뉴", "footer"],
  DisplayHeading: ["대표 제목", "히어로 제목", "display heading"],
  SectionHeading: ["섹션 제목", "섹션 헤더", "소제목", "section heading"],
  ArticleDisplayTitle: ["글 제목", "기사 제목", "태그", "article title"],
  ArticleCard: [
    "카드",
    "글 카드",
    "기사 카드",
    "북마크 목록",
    "card",
    "bookmark list",
  ],
  ArticleArchiveListItem: ["글 목록", "목록 행", "리스트 행", "list item"],
  ArticlesArchiveView: ["정렬", "보기 전환", "갤러리", "sort", "gallery"],
  ArticleSectionCarousel: ["캐러셀", "가로 스크롤", "슬라이더", "carousel"],
  RelatedArticles: ["관련 글", "추천 글", "related articles"],
  WellnessNewsDigest: ["브리핑", "뉴스 요약", "digest"],
  BookLoading: ["책 로딩", "서재 로딩", "리뷰 로딩", "책 아이콘", "book loading"],
  ArticlePreviewSkeleton: ["로딩", "스켈레톤", "loading", "skeleton"],
  AppPromotion: ["프로모션", "앱 배너", "광고 배너", "promotion"],
};

export function referenceFor(name: string) {
  return references[name === "PillLink" ? "PillButton" : name];
}

export function storyPath(id: string) {
  return (
    "/storybook/index.html?path=/docs/" + encodeURIComponent(id + "--docs")
  );
}

export function planReuse(request: string) {
  const text = request.trim().toLowerCase().replace(/\s+/g, " ");
  const matches = (term: string) =>
    /^[a-z ]+$/.test(term)
      ? new RegExp("(^|[^a-z])" + term + "s?([^a-z]|$)").test(text)
      : text.replaceAll(" ", "").includes(term.replaceAll(" ", ""));
  const navigation =
    /이동|바로 ?가기|더 ?보기|링크|navigate|link\b|view all/.test(text);
  const action = /저장|공유|제출|submit|save|action|삭제|실행/.test(text);
  const candidates = [...Object.keys(references), "PillLink"]
    .flatMap((name) => {
      const ref = referenceFor(name);
      const terms = [...(intents[name] ?? [])];
      if (name !== "PillLink") terms.push(ref.label);
      const hits = terms.filter(matches);
      const exact = text.includes(name.toLowerCase());
      if (name === "PillButton" && navigation && !action && !exact) return [];
      if (name === "PillLink" && navigation && /버튼|button/.test(text))
        hits.push("이동 버튼");
      if (!hits.length && !exact) return [];
      const reason = exact ? name : hits.sort((a, b) => b.length - a.length)[0];
      const score = exact
        ? 100
        : reason.length + (name === "PillLink" && navigation ? 4 : 0);
      return [
        {
          name,
          score,
          reason,
          source: `src/components/${ref.file}.tsx`,
          statement: `import { ${name} } from "@/components/${ref.file}";`,
          story: storyPath(ref.id),
          ...ref,
        },
      ];
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  const notes: string[] = [];
  if (
    candidates.some((c) => c.name === "ArticleCard") &&
    /버튼|북마크|저장|좋아요|bookmark|button|save/i.test(text)
  )
    notes.push(
      "ArticleCard의 링크 내부에 동작을 넣지 마세요. 카드와 저장 버튼을 형제 요소로 조합하고 포커스 순서를 확인하세요.",
    );
  if (
    candidates.some((c) => c.name === "ArticlesArchiveSearch") &&
    /도서|책|서재|사용자|상품|book|product|user/.test(text)
  )
    notes.push(
      "ArticlesArchiveSearch는 글 목록으로만 이동합니다. 검색 입력부를 분리하고 대상별 제출 경로를 주입하세요.",
    );
  if (/북마크|bookmark|좋아요/.test(text))
    notes.push(
      "저장 상태와 토글 동작은 별도 구현이 필요합니다. 상태를 aria-pressed로 전달하세요.",
    );
  if (/변형|새 크기|variant|새 색상/.test(text))
    notes.push(
      "기존 props로 표현할 수 없는 상태만 공통 변형으로 추가하고 Storybook에 예시를 남기세요.",
    );
  const decision = !candidates.length
    ? "추가 탐색"
    : notes.length
      ? "조합·확장 검토"
      : "재사용 우선";
  if (!candidates.length)
    notes.push(
      "등록된 컴포넌트 중 일치하는 항목이 없습니다. 기능 폴더와 src/components의 구현을 확인한 뒤 새 컴포넌트가 필요한지 판단하세요.",
    );
  return { decision, candidates, notes };
}
