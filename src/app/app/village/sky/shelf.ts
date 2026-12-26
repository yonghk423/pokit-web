import type { Locale } from "@/i18n/config";
import type { Entry } from "../types";
import { withLocale } from "@/lib/locale-path";

const stores = { ko: "kr", en: "us", ja: "jp", "zh-TW": "tw" } as const;
export type CafeStart = { book?: Entry; page: number; until?: number };

export function shopUrl(locale: Locale, monitor: boolean) {
  return withLocale(locale, "/app/library") + "?village=" + (monitor ? "monitor" : "member");
}

export function villageUrl(monitor: boolean) {
  return "/app/village" + (monitor ? "?monitor=1" : "");
}

export function cafeUrl(locale: Locale, monitor: boolean, itemId?: number, page = 0) {
  const params = new URLSearchParams({ room: "cafe" });
  if (monitor) params.set("monitor", "1");
  if (itemId && Number.isSafeInteger(itemId) && itemId > 0) {
    params.set("store", stores[locale]);
    params.set("book", String(itemId));
    if (page > 0) params.set("page", String(page + 1));
  }
  return "/app/village?" + params;
}

// Resolve title, cover and description from the catalogue, never from URL text.
export function cafeEntry(store?: string, id?: string): Entry | undefined {
  if (
    typeof store !== "string" ||
    typeof id !== "string" ||
    !/^(kr|us|jp|tw)$/.test(store) ||
    !/^[1-9]\d{0,11}$/.test(id)
  )
    return;
  const korean = store === "kr";
  const link = korean
    ? "https://www.yes24.com/product/goods/" + id
    : "https://books.apple.com/" + store + "/book/id" + id;
  return {
    source: korean ? "yes24" : "apple-books",
    book: { itemId: Number(id), title: "", author: "", link },
  };
}

export const shelf = {
  ko: {
    together: "같이 읽을 책",
    prevBooks: "이전 책 보기",
    nextBooks: "다음 책 보기",
    bookshop: "서점",
    aisle: "빌리지 공간",
    enter: ["서점 들어가기", "독서 카페 들어가기"],
    reviews: "감상 읽기",
    neighbors: "이웃이 추천한 책",
    readers: "이 책을 읽은 사람들",
    nearby: "함께 나누는 책 이야기",
    review: "감상 남기기",
    noReviews: "아직 올라온 글이 없어요.",
    cafe: "독서 카페",
    back: "이전 쪽",
    next: "다음 쪽",
    another: "다른 책 고르기",
    all: "모든 책",
    filter: "책별로 보기",
    loading: "책 정보를 불러오는 중",
    retry: "다시 시도",
    missing: "이 판본의 책 소개가 아직 없어요.",
    empty: "이 책에 대한 글을 찾지 못했어요.",
    description: "책 소개",
    page: "쪽",
    bring: "카페에서 같이 읽기",
    home: "빌리지로 돌아가기",
    charts: "베스트셀러에서 고른 책",
    find: "서재에서 책 찾기",
    guide: "마음에 드는 책을 골라 카페로 가져가세요.",
    error: "책 정보를 불러오지 못했어요.",
    square: "마을",
  },
  en: {
    together: "Books to read together",
    prevBooks: "Previous books",
    nextBooks: "Next books",
    bookshop: "Bookshop",
    aisle: "Village spaces",
    enter: ["Enter the bookshop", "Enter the reading café"],
    reviews: "Read reviews",
    neighbors: "From our readers",
    readers: "Reviews of this book",
    nearby: "Reader reviews",
    review: "Write a review",
    noReviews: "No reviews here yet.",
    cafe: "Reading café",
    back: "Previous",
    next: "Next",
    another: "Choose another book",
    all: "All books",
    filter: "Filter by book",
    loading: "Loading book details",
    retry: "Try again",
    missing: "No description for this edition yet.",
    empty: "No reviews for this edition in the posts loaded so far.",
    description: "Description",
    page: "Page",
    bring: "Read together at the café",
    home: "Back to Village",
    charts: "Picks from the charts",
    find: "Find books in the library",
    guide: "Choose a book to take to the café.",
    error: "Couldn’t load book details.",
    square: "Village",
  },
  ja: {
    together: "一緒に読む本",
    prevBooks: "前の本を表示",
    nextBooks: "次の本を表示",
    bookshop: "書店",
    aisle: "ビレッジの場所",
    enter: ["書店に入る", "読書カフェに入る"],
    reviews: "感想を読む",
    neighbors: "みんなのおすすめ",
    readers: "この本の感想",
    nearby: "みんなの感想",
    review: "感想を書く",
    noReviews: "まだ感想はありません。",
    cafe: "読書カフェ",
    back: "前のページ",
    next: "次のページ",
    another: "別の本を選ぶ",
    all: "すべての本",
    filter: "本で絞り込む",
    loading: "本の情報を読み込んでいます",
    retry: "もう一度",
    missing: "この版の紹介文はまだありません。",
    empty: "読み込んだ投稿にこの本の感想はありません。",
    description: "本の紹介",
    page: "ページ",
    bring: "カフェで一緒に読む",
    home: "ビレッジに戻る",
    charts: "ランキングから選んだ本",
    find: "書房で本を探す",
    guide: "好きな本を選んでカフェに持っていきましょう。",
    error: "本の情報を読み込めませんでした。",
    square: "街",
  },
  "zh-TW": {
    together: "一起讀的書",
    prevBooks: "上一組書籍",
    nextBooks: "下一組書籍",
    bookshop: "書店",
    aisle: "村莊空間",
    enter: ["進入書店", "進入閱讀咖啡館"],
    reviews: "閱讀書評",
    neighbors: "鄰居推薦的書",
    readers: "這本書的讀後感",
    nearby: "讀者書評",
    review: "撰寫書評",
    noReviews: "還沒有書評。",
    cafe: "閱讀咖啡館",
    back: "上一頁",
    next: "下一頁",
    another: "選另一本書",
    all: "所有書籍",
    filter: "依書籍篩選",
    loading: "正在載入書籍資訊",
    retry: "重試",
    missing: "此版本尚無簡介。",
    empty: "目前載入的文章中沒有這本書的心得。",
    description: "書籍簡介",
    page: "頁",
    bring: "在咖啡館一起讀",
    home: "回到村莊",
    charts: "排行榜選書",
    find: "到書房找書",
    guide: "挑一本喜歡的書帶到咖啡館。",
    error: "無法載入書籍資訊。",
    square: "村莊",
  },
};
