"use client";

import { createTranslator } from "@/i18n/create-translator";
import { useNanaMessages } from "@/i18n/nana-context";
import type source from "@/i18n/messages/ko/nana.json";

type NanaCatalog = Record<keyof typeof source, string>;

export const topics = ["find", "save", "log", "daylight"] as const;
export type Topic = (typeof topics)[number];

type GuideCopy = {
  name: string;
  greeting: string;
  hint: string;
  bookHint: string;
  dismiss: string;
  close: string;
  back: string;
  search: string;
  store: string;
  intro: string;
  questions: Record<Topic, string>;
  answers: Record<Topic, string>;
};

export function useGuideCopy(): GuideCopy {
  const t = createTranslator<NanaCatalog>(useNanaMessages());
  return {
    name: t("Daylight 앱 사용 도우미"),
    greeting: t("무엇이 궁금하세요?"),
    hint: t("서재 이용이 궁금하세요?"),
    bookHint: t("이 책을 기억해 두고 싶으세요?"),
    dismiss: t("말풍선 닫기"),
    close: t("대화 닫기"),
    back: t("다른 질문 보기"),
    search: t("책 검색하기"),
    store: t("App Store에서 받기"),
    intro: t("Daylight 둘러보기"),
    questions: {
      find: t("책은 어떻게 찾나요?"),
      save: t("읽고 싶은 책을 저장할 수 있나요?"),
      log: t("오늘 읽은 만큼 기록하고 싶어요"),
      daylight: t("Daylight는 어떤 앱인가요?"),
    },
    answers: {
      find: t(
        "책 제목이나 저자 이름으로 무료로 검색할 수 있어요. 아직 고른 책이 없다면 검색창 아래에서 관심 있는 주제를 눌러 보세요.",
      ),
      save: t(
        "Daylight 앱에서 무료로 저장할 수 있어요. Library 탭의 ‘책 둘러보기’에서 원하는 책을 열고 ‘이 책 선택’을 눌러 주세요.",
      ),
      log: t(
        "날짜별 독서 기록은 Daylight Pro 유료 기능이에요. Library 탭에서 책을 열고 ‘독서 히스토리’를 눌러 주세요. 월간 달력에서 오늘을 선택한 뒤 아래 기록 카드를 누르면 읽은 분량과 메모를 입력해 저장할 수 있어요.",
      ),
      daylight: t(
        "Daylight는 사진과 글로 하루를 남기는 일기 앱이에요. 서재에 책을 담고 감상평을 쓰는 건 무료예요. 날짜별로 읽은 분량을 기록하려면 유료 구독인 Daylight Pro가 필요해요.",
      ),
    },
  };
}
