import { useId, useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import tokens from "../../public/downloads/pokit-web.tokens.json";
import { Foundations } from "./foundations";
import { contrastRatio } from "./contrast";
import s from "./handbook.module.css";

type Color = keyof typeof tokens.color;
const roles: Record<Color, string> = {
  paper: "기본 페이지 바탕",
  panel: "밝은 패널과 어두운 바탕 위 테두리",
  ink: "제목 · 본문 · 포커스",
  muted: "설명 · 날짜 · 메타 정보",
  line: "강한 경계선",
  "fine-line": "보조 구분선",
  wash: "출처 링크 호버",
  "village-parchment": "마을 광장의 종이 바탕",
  "village-muted": "마을과 서재 보조 설명",
  "village-leaf": "마을 화분의 잎사귀와 리뷰 수정 버튼",
  "village-red": "리뷰 공감 하트와 삭제 버튼",
  "village-rose": "야간 모드의 리뷰 공감 하트와 삭제 버튼",
  "village-terracotta": "독서 커뮤니티 리뷰 작성 버튼 배경",
  "village-cream": "독서 커뮤니티 리뷰 작성 버튼 글자",
  "village-apricot": "마을 창가의 주황색 수채화",
  "library-surface": "서재 책장의 밝은 바탕",
  "village-ink": "마을 간판과 거리 선화",
  "village-sheet": "마을 서점과 커뮤니티 창",
  "village-blue": "서재 제목과 선화",
  "village-surface": "독서 카페와 서점의 책장",
  "village-night": "야간 마을 배경",
  "village-moon": "야간 마을 선화",
  "village-gold": "마을의 햇빛",
  "village-glass": "낮의 창문",
  "village-lamp": "밤의 가로등",
  "village-window": "밤의 창문",
  "village-leather": "독서 카페 책갈피",
  "village-binding": "책장 테두리",
  "library-paper": "서재 종이 바탕",
  "library-ink": "서재 본문",
  "library-muted": "서재 설명",
  "library-green": "서재 책장 제목",
  "library-mint": "서재 추천 배경",
  "library-shadow": "종이와 표지 그림자",
  "library-margin": "노트 여백선",
  "library-rule": "노트 가로선",
  "library-scroll": "서재 스크롤 막대",
  "library-lemon": "노란 책갈피",
  "library-sky": "하늘색 책갈피",
  "library-cream": "크림색 책갈피",
  "library-focus": "서재 키보드 포커스",
  "library-link": "서재 링크",
  "library-mint-edge": "추천 테두리",
  "library-underline": "검색어 밑줄",
  "library-selected": "선택한 검색어",
  "library-slip": "서재 쪽지",
  "library-pine": "서재 검색 아이콘",
  "library-placeholder": "검색 도움말",
  "library-search": "검색 버튼",
  "library-tab-edge": "선택한 책갈피 테두리",
  "library-cloth": "표지 바탕",
  "library-spine": "책등",
  "library-rank": "순위 배경",
  "library-rank-ink": "첫 순위 번호",
  "library-position": "순위 번호",
  "library-note": "메모 배경",
  "library-highlight": "책 소개 강조",
  "library-overlay": "책 소개 뒷배경",
  "library-skeleton": "책 로딩 글줄",
  "library-loading": "책 로딩 표지",
  "library-navy": "서점 검색과 대화상자 제목",
  "library-caption": "서점 보조 문구",
  "library-hint": "서점 검색 안내",
  "library-hover": "서점 버튼 호버",
  "library-disabled": "비활성 검색 버튼",
  "village-paper": "빌리지와 서재의 낮 배경",
  brand: "버튼의 점 · 장식",
  "brand-soft": "밝은 강조 면",
  green: "분류명 · 보조 제목",
  "green-soft": "보조 배경",
  radio: "라디오 계열 보조색",
  indigo: "섹션 경계 · 본문 링크",
  pink: "강조 배경",
  "pink-soft": "연한 보조 면",
  "pink-pastel": "파스텔 강조",
  beige: "따뜻한 보조 면",
  "tertiary-light": "밝은 보조 강조",
  "button-surface": "공통 버튼 기본 면",
  "button-hover": "공통 버튼 호버",
};
const names = Object.keys(tokens.color) as Color[];
function Contrast() {
  const [text, setText] = useState<Color>("ink");
  const [bg, setBg] = useState<Color>("paper");
  const ratio = contrastRatio(tokens.color[text].$value.hex, tokens.color[bg].$value.hex);
  return (
    <section>
      <h2>글자와 배경 대비</h2>
      <div className={s.pair}>
        {(
          [
            ["글자", text, setText],
            ["배경", bg, setBg],
          ] as const
        ).map(([label, value, change]) => (
          <label key={label}>
            {label}
            <select
              value={value}
              onChange={(event) => change(event.target.value as Color)}
            >
              {names.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div
        className={s.swatchDemo}
        aria-hidden="true"
        style={{
          backgroundColor: tokens.color[bg].$value.hex,
          color: tokens.color[text].$value.hex,
        }}
      >
        일상 루틴과 웰니스.　POKIT Web
      </div>
      <p aria-live="polite">
        <b>{ratio.toFixed(2)}:1　</b>
        {ratio >= 4.5
          ? "일반 글자 AA 충족"
          : ratio >= 3
            ? "큰 글자 AA만 충족"
            : "글자색 조합을 바꿔 주세요."}
      </p>
      <p>
        불투명한 단색 기준입니다. 작은 본문은 4.5:1 이상, 큰 글자는 3:1 이상이
        필요합니다. 사진·그라데이션은 실제 배경 위에서 다시 확인하세요.
      </p>
      <a
        className={s.cite}
        href="https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html"
        target="_blank"
        rel="noreferrer"
      >
        WCAG 2.2 · 1.4.3 ↗
      </a>
    </section>
  );
}
function Palette() {
  const [format, setFormat] = useState<"css" | "hex">("css");
  const [message, setMessage] = useState(
    "색상 견본을 누르면 선택한 형식으로 복사합니다.",
  );
  const status = useId();
  return (
    <div className={s.book}>
      <span className={s.eyebrow}>Foundations　/　Color</span>
      <h1>색상 토큰</h1>
      <div className={s.row}>
        <p>POKIT 웹의 테마에서 내보낸 {names.length}개 색상입니다.</p>
        <div className={s.filters}>
          {(["css", "hex"] as const).map((type) => (
            <button
              key={type}
              aria-pressed={format === type}
              onClick={() => setFormat(type)}
            >
              {type.toUpperCase()}
            </button>
          ))}
        </div>
      </div>
      <p role="status" id={status}>
        {message}
      </p>
      <div className={s.palette}>
        {names.map((name) => {
          const color = tokens.color[name].$value.hex;
          const value = format === "hex" ? color : "var(--color-" + name + ")";
          return (
            <button
              key={name}
              aria-describedby={status}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(value);
                  setMessage(value + " 복사 완료");
                } catch {
                  setMessage("직접 복사해 주세요　" + value);
                }
              }}
            >
              <i style={{ backgroundColor: color }} />
              <b>{name}</b>
              <code>{color}</code>
              <span>{roles[name]}</span>
            </button>
          );
        })}
      </div>
      <Contrast />
    </div>
  );
}
const meta = {
  title: "기본 스타일/디자인 토큰",
  id: "pokit-tokens",
  parameters: {
    controls: { disable: true },
    docs: {
      description: {
        component:
          "토큰 값은 public/downloads/pokit-web.tokens.json과 동일합니다. 같은 색상이어도 동작과 용도에 따라 다른 이름을 사용할 수 있습니다. 예를 들어 강조 점에는 brand, 출처 링크에는 wash를 씁니다.",
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;
export const Tokens: Story = { name: "색상과 복사", render: () => <Palette /> };
export const Compare: Story = {
  name: "대비 검사",
  render: () => (
    <div className={s.book}>
      <Contrast />
    </div>
  ),
};
export const All: Story = {
  name: "토큰 전체 목록",
  render: () => <Foundations />,
};
