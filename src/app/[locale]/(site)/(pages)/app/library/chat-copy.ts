"use client";

import { createTranslator } from "@/i18n/create-translator";
import { useNanaMessages } from "@/i18n/nana-context";
import type source from "@/i18n/messages/ko/nana.json";

type NanaCatalog = Record<keyof typeof source, string>;

type Copy = {
  title: string;
  country: string;
  searchCountry: string;
  noCountry: string;
  gender: string;
  age: string;
  skip: string;
  genders: [string, string];
  placeholder: string;
  send: string;
  sent: string;
  thanks: string;
  operator: string;
  visitor: string;
  resume: string;
  reset: string;
  confirm: string;
  failure: string;
  retry: string;
  limited: string;
  sync: string;
  waiting: string;
};

export function useChatCopy(): Copy {
  const t = createTranslator<NanaCatalog>(useNanaMessages());
  return {
    title: t("운영자에게 피드백 보내기"),
    country: t("국적"),
    searchCountry: t("국가명 또는 국가 코드 검색"),
    noCountry: t("일치하는 국가가 없어요."),
    gender: t("성별"),
    age: t("연령대"),
    skip: t("응답 안 함"),
    genders: [t("여성"), t("남성")],
    placeholder: t("어떤 점이 더 좋아지면 좋을까요?"),
    send: t("보내기"),
    sent: t("전송 완료"),
    thanks: t("피드백 감사합니다!"),
    operator: t("운영자"),
    visitor: t("나"),
    resume: t("운영자와 대화 이어가기"),
    reset: t("새 문의"),
    confirm: t(
      "새 문의를 시작하면 이 기기에서 이전 대화와 이후 답변을 볼 수 없어요. 계속할까요?",
    ),
    failure: t(
      "보내지 못했어요. 잠시 후 다시 시도하거나 이메일로 문의해 주세요.",
    ),
    retry: t("다시 연결"),
    limited: t("메시지가 많아요. 잠시 후 다시 시도해 주세요."),
    sync: t("대화를 불러오지 못했어요."),
    waiting: t(
      "답변은 이 기기의 같은 브라우저나 앱에서 확인해 주세요. 시간이 걸릴 수 있어요.",
    ),
  };
}
