import type { Locale } from "@/i18n/config";
import type { Entry } from "../types";
import { withLocale } from "@/lib/locale-path";

const stores = { ko: "kr", en: "us", ja: "jp", "zh-TW": "tw" } as const;
export type CafeStart = { book?: Entry; page: number };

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
    prevBooks: "이전 책 보기",
    nextBooks: "다음 책 보기",
    bookshop: "서점",
    aisle: "빌리지 공간",
    enter: ["서점 들어가기", "독서 커뮤니티 들어가기"],
    signInToReview: "로그인 후 리뷰 쓰기",
    neighbors: "이웃이 추천한 책",
    readers: "이 책의 리뷰",
    allReviews: "모든 리뷰",
    nearby: "독자 리뷰",
    review: "리뷰 쓰기",
    noReviews: "아직 올라온 리뷰가 없어요.",
    cafe: "독서 커뮤니티",
    back: "이전 쪽",
    next: "다음 쪽",
    another: "다른 책 고르기",
    all: "모든 책",
    filter: "책별로 보기",
    loading: "책 정보를 불러오는 중",
    retry: "다시 시도",
    missing: "이 판본의 책 소개가 아직 없어요.",
    empty: "이 책에 대한 리뷰를 찾지 못했어요.",
    description: "책 소개",
    page: "쪽",
    bring: "이 책의 리뷰 보기",
    home: "빌리지로 돌아가기",
    charts: "베스트셀러에서 고른 책",
    find: "서재에서 책 찾기",
    guide: "책을 골라 다른 독자의 리뷰를 읽어 보세요.",
    error: "책 정보를 불러오지 못했어요.",
    square: "마을",
  },
  en: {
    prevBooks: "Previous books",
    nextBooks: "Next books",
    bookshop: "Bookshop",
    aisle: "Village spaces",
    enter: ["Enter the bookshop", "Enter the reading community"],
    signInToReview: "Sign in to write a review",
    neighbors: "From our readers",
    readers: "Reviews of this book",
    allReviews: "All reviews",
    nearby: "Reader reviews",
    review: "Write a review",
    noReviews: "No reviews here yet.",
    cafe: "Reading community",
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
    bring: "View reviews for this book",
    home: "Back to Village",
    charts: "Picks from the charts",
    find: "Find books in the library",
    guide: "Choose a book to see what other readers think.",
    error: "Couldn’t load book details.",
    square: "Village",
  },
  ja: {
    prevBooks: "前の本を表示",
    nextBooks: "次の本を表示",
    bookshop: "書店",
    aisle: "ビレッジの場所",
    enter: ["書店に入る", "読書コミュニティに入る"],
    signInToReview: "ログインして感想を書く",
    neighbors: "みんなのおすすめ",
    readers: "この本の感想",
    allReviews: "すべての感想",
    nearby: "みんなの感想",
    review: "感想を書く",
    noReviews: "まだ感想はありません。",
    cafe: "読書コミュニティ",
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
    bring: "この本の感想を見る",
    home: "ビレッジに戻る",
    charts: "ランキングから選んだ本",
    find: "書房で本を探す",
    guide: "気になる本を選んで、ほかの読者の感想を読んでみましょう。",
    error: "本の情報を読み込めませんでした。",
    square: "街",
  },
  "zh-TW": {
    prevBooks: "上一組書籍",
    nextBooks: "下一組書籍",
    bookshop: "書店",
    aisle: "村莊空間",
    enter: ["進入書店", "進入閱讀社群"],
    signInToReview: "登入後撰寫書評",
    neighbors: "鄰居推薦的書",
    readers: "這本書的讀後感",
    allReviews: "所有書評",
    nearby: "讀者書評",
    review: "撰寫書評",
    noReviews: "還沒有書評。",
    cafe: "閱讀社群",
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
    bring: "查看這本書的書評",
    home: "回到村莊",
    charts: "排行榜選書",
    find: "到書房找書",
    guide: "選一本書，看看其他讀者的心得。",
    error: "無法載入書籍資訊。",
    square: "村莊",
  },
};
