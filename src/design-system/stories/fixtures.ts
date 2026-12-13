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

// Fixed public article references keep comparisons independent of CMS publishing.
const covers = [
  [
    "daylight-weekly-reading-two-sessions-2026-12-13",
    "책 한 권을 이틀에 걸쳐 읽고 기록하기",
    "나무 탁자 위에 펼친 책과 라테, 불을 켠 양초",
    "85e05ab7d6b79d366e188bbbe1c336fd269d8797-1600x1051",
    "2026-12-13",
    "사진 일기와 독서 메모에서 어제 읽은 쪽을 다시 찾아봅니다.",
  ],
  [
    "daylight-weekly-reading-day-in-two-records-2026-12-06",
    "독서한 하루를 사진과 메모로 남기기",
    "커피를 곁에 두고 노트에 글을 쓰는 손",
    "9f1c9cd6f420e7005b32f13b335cd3af3c39a111-1600x1067",
    "2026-12-06",
    "책을 읽은 날의 사진과 짧은 문장을 한 날짜에 모아 보세요.",
  ],
  [
    "daylight-weekly-library-one-book-2026-11-29",
    "책 표지와 기억하고 싶은 한 문장",
    "책상 위의 펼친 책과 펜, 연필",
    "540e537af7d4ddd574b9e102614dea3126cd8b45-1600x1067",
    "2026-11-29",
    "한 권을 서재에 더하고 감상평을 적어 보세요.",
  ],
  [
    "daylight-weekly-photo-layout-check-2026-11-28",
    "사진과 글이 잘 보이는 일기 만들기",
    "책상 위에 펼친 노트와 펜",
    "4037e0908ea6a834f0a62d2f94351a07e21f2e93-1600x1067",
    "2026-11-28",
    "사진의 가장자리와 글자 간격을 조절하는 방법입니다.",
  ],
  [
    "daylight-weekend-retrieval-drill-2026-11-27",
    "지난 주말의 사진 일기 다시 찾기",
    "펼친 책 옆 탁자에 놓인 커피 한 잔",
    "22df590a609a180bb975c944b501a66d2402b8d9-1600x2000",
    "2026-11-27",
    "기억나는 단어를 단서로 기록을 찾습니다.",
  ],
  [
    "daylight-two-photos-next-week",
    "사진 두 장으로 다음 주 약속 정하기",
    "노트에 생각을 적으며 잠시 멈춰 있는 손",
    "5c714fb61380e2c821cdad6730fa8d663dd05f1b-1600x2400",
    "2026-11-26",
    "다시 하고 싶은 일을 사진으로 정합니다.",
  ],
];
export const feed: ArticleCardData[] = covers.map(
  ([slug, title, imageAlt, id, publishedAt, description]) => ({
    slug,
    title,
    imageAlt,
    publishedAt,
    description,
    category: "Weekly",
    coverImage: { asset: { _ref: "image-" + id + "-jpg" } },
  }),
);

// Omit one cover deliberately to exercise the fallback in card and row stories.
export const articles: ArticleCardData[] = [
  feed[0],
  { ...feed[1], coverImage: null, imageAlt: "" },
  feed[2],
];

export const digest: WellnessDigestData = {
  weekOf: "2026-12-13",
  title: "이번 주 브리핑",
  intro:
    "읽은 쪽을 표시하고, 사진과 짧은 메모로 독서 기록을 이어 가는 방법을 모았습니다.",
  editorNote:
    "책을 덮기 전 마지막으로 읽은 쪽과 다음에 읽을 첫 문장을 한 줄로 남겨 보세요.",
  items: articles.map((article) => ({
    headline: article.title,
    summary: article.description ?? article.title,
    sourceName: "POKIT",
    sourceUrl: "https://www.pokitstory.com" + archiveHref + "/" + article.slug,
  })),
  relatedArticles: feed.slice(3),
};
