import { createTranslator } from "@/i18n/create-translator";
import type { LibraryMessages } from "@/i18n/get-library-messages";

// Village can display either provider in every language.
export function bookPreviewLabels(messages: LibraryMessages) {
  const t = createTranslator<LibraryMessages>(messages);
  const source = (store: string) => ({
    buy: t("{{store}}에서 책 보기", { store }),
    attribution: t("도서 정보와 표지는 {{store}}에서 제공하며, 상품 페이지에서 최신 정보를 확인할 수 있어요.", { store }),
  });
  return {
    providers: { yes24: source("YES24"), "apple-books": source("Apple Books") },
    close: t("닫기"),
    detail: t("책 소개"),
    loading: t("책을 불러오고 있어요…"),
    noInfo: t("등록된 정보가 없습니다."),
    infoError: t("정보를 불러오지 못했습니다."),
    contents: t("목차"),
    author: t("저자 소개"),
  };
}

export type BookPreviewLabels = ReturnType<typeof bookPreviewLabels>;
