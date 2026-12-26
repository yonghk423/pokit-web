import { categoryLabels, feed } from "./fixtures";
import videoMessages from "@/i18n/messages/ko/home-video.json";
import downloadMessages from "@/i18n/messages/ko/app-download.json";

export { feed };
export const labels = {
  label: "언어 선택",
  ko: "한국어",
  en: "English",
  ja: "日本語",
  "zh-TW": "繁體中文",
};
export const header = {
  locale: "ko",
  initialInApp: false,
  tagline: "일상 루틴과 웰니스를 위한 포켓 가이드",
  homeAria: "POKIT 홈",
  app: "App",
  library: "Daylight Library",
  libraryAppLabel: "라이브러리",
  contact: "Contact",
  languageLabels: labels,
} as const;
export const hero = {
  locale: "ko" as const,
  line1: "일상 루틴과 웰니스.",
  accent: "포켓",
  rest: "가이드.",
  feedTitle: "이번 주 이야기",
  feedPrevLabel: "이전 이야기",
  feedNextLabel: "다음 이야기",
  videoMessages,
  downloadMessages,
  heroArticles: feed,
  feedArticles: feed,
  categoryLabels,
};
export const viewLabels = {
  viewModeAria: "보기 방식",
  viewGrid: "갤러리",
  viewList: "리스트",
  sortAria: "정렬",
  sortNewest: "최신순",
  sortOldest: "오래된순",
};
