// IDs also drive the handbook index. Keep existing deep links intact.
type Reference = {
  id: string;
  label: string;
  group: string;
  file: string;
  use: string;
  behavior: string;
  check: string;
};
export const references: Record<string, Reference> = {
  PillButton: {
    id: "컴포넌트-입력-및-작업-공통-버튼",
    label: "공통 버튼",
    group: "입력 및 작업",
    file: "pill-button",
    use: "검색·저장처럼 현재 화면에서 실행할 때는 PillButton, 주소가 바뀌는 ‘모두 보기’는 PillLink를 사용합니다. 대시보드 목록은 useReportPage로 이전·다음 버튼과 범위 선택, 전체 보기를 함께 제공합니다.",
    behavior:
      "좌우 16px, 상하 8px 여백과 6px 민트색 점이 기본입니다. leadingIcon으로 점을 장식용 아이콘으로 바꿀 수 있습니다. 폼 제출은 type=submit을 명시합니다.",
    check:
      "Tab으로 외곽선을 확인합니다. 버튼은 Enter와 Space로 실행되고 비활성 버튼은 포커스 순서에서 빠져야 합니다.",
  },
  ArticlesArchiveSearch: {
    id: "컴포넌트-입력-및-작업-검색창",
    label: "검색창",
    group: "입력 및 작업",
    file: "articles-archive-search",
    use: "글의 제목과 설명, 키워드에서 찾을 때 사용합니다. 분류 선택은 분류 탭으로 분리합니다.",
    behavior:
      "공백만 입력한 경우 초기화 링크를 숨깁니다. 새 검색은 첫 페이지부터 시작하고 기존 분류와 오래된순을 유지합니다.",
    check:
      "레이블을 누르면 입력창에 포커스가 갑니다. ‘&’와 ‘+’가 포함된 검색어, 한국어 조합 후 Enter, 초기화 후 URL을 확인합니다.",
  },
  SiteHeaderNav: {
    id: "pokit-header",
    label: "사이트 헤더",
    group: "탐색",
    file: "site-header-nav",
    use: "공개 웹 페이지 상단에 한 번 배치합니다. 로고는 현재 언어의 홈으로 이동합니다.",
    behavior:
      "900px부터 소개 문구와 언어 목록을 표시합니다. 그보다 좁으면 언어 메뉴를 접고 440px 미만에서는 지구본으로 표시합니다. 460px 미만에서는 로고 아이콘만 남깁니다. 앱 안의 라이브러리 헤더에는 Daylight 아이콘과 현지화한 라이브러리 이름을 표시합니다.",
    check:
      "320px에서 양쪽 끝이 가려지지 않는지, Daylight와 Library 경로에서 현재 표시가 중복되지 않는지 확인합니다.",
  },
  LanguageSwitcher: {
    id: "pokit-language",
    label: "언어 전환",
    group: "탐색",
    file: "language-switcher",
    use: "현재 페이지에서 한국어, 영어, 일본어, 번체 중국어 사이를 전환합니다.",
    behavior:
      "가로 목록은 현재 언어를 흰 배경으로 표시합니다. 드롭다운은 현재 언어에 체크가 붙습니다. onLocaleChange를 전달하면 가로 목록은 버튼으로, 드롭다운은 기기의 기본 선택 목록으로 동작합니다.",
    check:
      "현재 표시가 하나인지 확인합니다. 메뉴를 키보드로 열고 Escape로 닫아 트리거에 포커스가 돌아오는지 확인합니다.",
  },
  ArticlesArchiveSections: {
    id: "pokit-categories",
    label: "분류 탭",
    group: "탐색",
    file: "articles-archive-sections",
    use: "아카이브 안에서 한 번에 하나의 분류만 선택합니다. 전체로 돌아갈 때는 ‘모든 이야기’를 사용합니다.",
    behavior:
      "공간은 section=space, 나머지는 category로 연결합니다. 검색어와 정렬은 유지하고 페이지를 1로 되돌립니다.",
    check:
      "밑줄과 aria-current가 한 링크에만 있는지, 작은 화면에서 분류가 두 줄로 자연스럽게 넘어가는지 확인합니다.",
  },
  ArticlePagination: {
    id: "컴포넌트-탐색-페이지-이동",
    label: "페이지 이동",
    group: "탐색",
    file: "article-pagination",
    use: "결과가 두 페이지 이상일 때 목록 하단에 둡니다. 페이지 번호는 1부터 시작합니다.",
    behavior:
      "현재 번호는 링크가 아닌 선택 표시입니다. 첫 페이지의 이전, 마지막 페이지의 다음은 이동하지 않습니다.",
    check:
      "필터와 검색어를 적용한 뒤 다른 페이지로 이동합니다. 조건이 보존되고 현재 페이지와 비활성 항목이 Tab 순서에서 제외돼야 합니다.",
  },
  SiteFooter: {
    id: "pokit-footer",
    label: "사이트 푸터",
    group: "탐색",
    file: "site-footer",
    use: "글과 목록의 끝에 정책, 지원, 다운로드 경로를 모읍니다.",
    behavior:
      "현재 언어에 맞는 개인정보 처리 안내와 앱 지원 링크를 표시합니다. 앱 소개 페이지에서는 중복되는 브랜드 문구를 숨깁니다.",
    check:
      "지원 링크의 언어, QR 코드 주변 여백, 키보드 탐색 순서를 확인합니다.",
  },
  DisplayHeading: {
    id: "pokit-display",
    label: "대표 제목",
    group: "편집",
    file: "display-heading",
    use: "홈처럼 화면 전체를 대표하는 두 줄 제목에 사용합니다. 여러 섹션의 제목에는 SectionHeading을 씁니다.",
    behavior:
      "line1은 첫 줄이고 강조할 짧은 단어만 accent에 담습니다. rest는 강조 뒤에 이어지는 일반 글자입니다.",
    check:
      "강조를 제거해도 뜻이 전달되어야 합니다. 한국어와 영문에서 행 높이와 마지막 단어의 줄바꿈을 확인합니다.",
  },
  SectionHeading: {
    id: "컴포넌트-편집-섹션-제목",
    label: "섹션 제목",
    group: "편집",
    file: "section-heading",
    use: "콘텐츠 묶음의 시작을 표시합니다. 상위 페이지 제목 다음에 오는 h2입니다.",
    behavior:
      "상단 2px 인디고 선과 20px 간격으로 구분합니다. 전체 목록이 있을 때만 viewAllHref와 레이블을 넣습니다.",
    check:
      "긴 제목일 때 이동 링크가 다음 줄로 내려가도 잘리지 않는지 확인합니다.",
  },
  ArticleDisplayTitle: {
    id: "pokit-headline",
    label: "글 제목과 태그",
    group: "편집",
    file: "article-display-title",
    use: "카드와 글 상세의 제목 표기를 통일합니다. 분류와 문구를 바탕으로 보조 태그가 만들어집니다.",
    behavior:
      "제목 계층은 as로 지정합니다. 어두운 바탕에서만 onDark를 사용합니다. 태그는 독립된 필터가 아닙니다.",
    check:
      "태그를 읽지 않아도 제목이 명확해야 합니다. 스크린 리더가 같은 키워드를 중복 낭독하지 않는지 확인합니다.",
  },
  ArticleCard: {
    id: "컴포넌트-편집-글-카드",
    label: "글 카드",
    group: "편집",
    file: "article-card",
    use: "대표 글은 feature, 갤러리는 vertical, 좁은 목록은 compact, 작은 추천은 mini를 선택합니다.",
    behavior:
      "대표 이미지는 16:10, 세로형은 4:5입니다. compact는 정사각에서 좁은 화면의 4:3으로 바뀝니다. 이미지가 없으면 분류가 표시됩니다.",
    check:
      "제목이 링크의 이름이 됩니다. 카드 안에 추가 버튼을 넣지 않습니다. 제목이 긴 글과 날짜가 없는 글을 함께 확인하세요.",
  },
  ArticleArchiveListItem: {
    id: "컴포넌트-편집-글-목록-행",
    label: "글 목록 행",
    group: "편집",
    file: "article-archive-list-item",
    use: "표지보다 글 제목과 설명을 비교하는 읽기 목록에 사용합니다. ul 안에 넣습니다.",
    behavior:
      "요약은 두 줄까지 표시합니다. 560px 미만에서 4:3 표지가 아래로 내려가고 이미지가 없으면 해당 영역이 사라집니다.",
    check:
      "한 행에 이동 링크가 하나인지, 긴 요약과 표지 누락이 겹쳐도 날짜와 제목이 보이는지 확인합니다.",
  },
  ArticlesArchiveView: {
    id: "pokit-view",
    label: "정렬과 보기 전환",
    group: "목록",
    file: "articles-archive-view",
    use: "현재 검색 결과의 순서와 배치를 조절합니다. 분류와 검색창 아래에 둡니다.",
    behavior:
      "정렬은 URL에, 갤러리·리스트 선택은 이 브라우저에 저장됩니다. 갤러리는 1열, 2열, 4열로 바뀝니다.",
    check:
      "보기 전환에는 aria-pressed, 정렬에는 aria-current를 사용합니다. 공유한 URL에는 보기 방식이 포함되지 않습니다.",
  },
  ArticleSectionCarousel: {
    id: "pokit-carousel",
    label: "카드 캐러셀",
    group: "목록",
    file: "article-section-carousel",
    use: "홈의 주제별 글을 가로로 훑거나 좁은 보조 열에 세로로 쌓을 때 사용합니다.",
    behavior:
      "grid는 3열 또는 4열, rail은 한 열입니다. 스크롤 경계에서 이동 버튼을 비활성화합니다.",
    check:
      "첫 항목과 마지막 항목, 터치 스크롤과 키보드 탐색을 확인합니다. 예제는 자동 재생과 섞기를 끈 상태입니다.",
  },
  RelatedArticles: {
    id: "컴포넌트-편집-관련-글-모음",
    label: "관련 글 모음",
    group: "목록",
    file: "related-articles",
    use: "본문 뒤에서 동일 주제의 글을 더 읽도록 연결합니다.",
    behavior:
      "목록 링크는 분류 전체로, 각 카드는 글 상세로 연결합니다. 관련 글이 없으면 호출하는 쪽에서 섹션을 생략합니다.",
    check:
      "현재 읽는 글을 제외하고 각 카드와 전체 목록의 목적지가 일치하는지 확인하세요.",
  },
  WellnessNewsDigest: {
    id: "컴포넌트-편집-주간-브리핑",
    label: "주간 브리핑",
    group: "편집",
    file: "wellness-news-digest",
    use: "홈에는 maxItems로 요약을, 전용 페이지에는 titleAs=h1과 showExtras로 전체 내용을 표시합니다.",
    behavior:
      "발행 항목이 없으면 섹션을 렌더링하지 않습니다. 날짜, 편집자 노트와 관련 글은 데이터가 있을 때만 표시합니다.",
    check:
      "각 항목의 원문 주소와 출처 이름을 대조합니다. 주차와 전체 보기 경로가 같은 주의 콘텐츠인지 확인하세요.",
  },
  BookLoading: {
    id: "pokit-book-loading",
    label: "책 로딩",
    group: "피드백",
    file: "daylight-book",
    use: "서재에서 책을 찾거나 독서 커뮤니티에서 리뷰를 불러올 때 사용합니다.",
    behavior: "첫 화면부터 SVG로 책장이 넘어갑니다. useBookLoading은 화면 배치와 글꼴 준비까지 기다립니다. 서재와 빌리지 첫 화면에서는 fullscreen으로 종이색 배경 중앙에 책과 진행률을 표시합니다. phase는 경로 전환(route), 콘텐츠 준비(content), 화면 배치(layout) 단계의 예상 진행률을 나타냅니다. label로 현재 언어의 상태를 전달하고, 상위 로딩 화면에서 상태를 알리는 경우에만 생략합니다.",
    check: "동작 줄이기에서는 책이 정지합니다. 요청이 끝나면 아이콘이 사라지고 결과, 빈 상태 또는 재시도가 나타나야 합니다.",
  },
  ArticlePreviewSkeleton: {
    id: "pokit-loading",
    label: "글 로딩",
    group: "피드백",
    file: "article-preview-skeleton",
    use: "글을 열 때 제목을 이미 알면 본문만, 모르면 전체 골격을 먼저 표시합니다.",
    behavior:
      "불러오는 중에는 aria-busy를 표시하고 장식 선은 접근성 트리에서 제외합니다.",
    check:
      "데이터 로드 후 실제 제목과 본문으로 교체되고 재시도나 빈 결과에서 골격이 계속 남지 않아야 합니다.",
  },
  AppPromotion: {
    id: "pokit-promotion",
    label: "웹 프로모션 배너",
    group: "편집",
    file: "app-promotion",
    use: "홈, 글 목록, 본문에서 Daylight 소개와 스토어로 연결하는 웹 배너입니다.",
    behavior:
      "화면 위치와 언어에 따라 문구와 이미지가 달라집니다. 작은 화면에서는 이미지 영역만 가로로 스크롤합니다.",
    check:
      "소개 링크와 스토어 링크를 구분합니다. 이미지 갤러리를 키보드로 스크롤하고 본문 너비가 늘어나지 않는지 확인합니다.",
  },
};
