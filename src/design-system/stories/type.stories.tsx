import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { DisplayHeading } from "@/components/display-heading";
import { SectionHeading } from "@/components/section-heading";
import s from "../handbook.module.css";

const styles = [
  [
    "대표 제목",
    "37.6–69.6px · 500 · 1.08",
    "text-[clamp(2.35rem,5.8vw,4.35rem)] font-medium leading-[1.08] tracking-[-0.035em]",
  ],
  [
    "세리프 강조",
    "Instrument Serif · 400 italic",
    "font-serif text-[clamp(2.2rem,5.4vw,4rem)] italic font-normal",
  ],
  [
    "섹션 제목",
    "26.4–37.6px · 600 · 1.1",
    "text-[clamp(1.65rem,3vw,2.35rem)] font-semibold leading-[1.1] tracking-[-0.03em]",
  ],
  [
    "세로 카드 제목",
    "16.8px · 800 · 1.22",
    "text-[1.05rem] font-extrabold leading-[1.22] tracking-[-0.025em]",
  ],
  ["글 본문", "18px · 400 · 1.7", "text-[1.125rem] leading-[1.7]"],
  [
    "공통 버튼",
    "12.48px · 600 · 1.6",
    "text-[.78rem] font-semibold tracking-[.02em] leading-[1.6]",
  ],
  ["분류 · 날짜", "12px · 600 · 0.05em", "label-caps text-green"],
] as const;

function Typography({ sample }: { sample: string }) {
  return (
    <div className={s.book + " " + s.sheet}>
      <span className={s.eyebrow}>Foundations　/　Typography</span>
      <h1>글자 크기와 위계</h1>
      <p>
        Controls에서 문구를 바꿔 제목과 본문의 줄바꿈을 비교합니다. 기본 글자
        크기 16px에서 계산한 값입니다.
      </p>
      {styles.map(([name, note, cls]) => (
        <div key={name} className={s.scale}>
          <div>
            <strong>{name}</strong>
            <code>{note}</code>
          </div>
          <div className={cls}>{sample}</div>
        </div>
      ))}
      <section>
        <h2>문자별 서체</h2>
        <p>
          영문 기본 서체는 Hanken Grotesk, 이탤릭 강조는 Instrument Serif입니다.
          한글 본문은 시스템 글꼴, 세리프 강조는 Noto Serif KR을 사용합니다.
          기기에 따라 대체 서체와 줄바꿈이 달라질 수 있습니다.
        </p>
      </section>
    </div>
  );
}
const meta = {
  title: "기본 스타일/타이포그래피",
  id: "pokit-type",
  component: Typography,
  args: { sample: "일상의 기록　Daily notes" },
  argTypes: {
    sample: { control: "text", description: "행 길이와 언어를 비교할 문구" },
  },
} satisfies Meta<typeof Typography>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Scale: Story = { name: "글자 크기 비교" };
export const Long: Story = {
  name: "긴 한글 문장",
  args: {
    sample:
      "사진 한 장으로 지난 주말의 기억을 다시 꺼내려면 어떻게 해야 할까요?",
  },
};
export const Locales: Story = {
  name: "4개 언어의 제목",
  parameters: { controls: { disable: true } },
  render: () => (
    <div className="mx-auto grid max-w-5xl gap-8">
      {[
        ["ko", "일상 루틴과 웰니스.", "포켓", "가이드."],
        ["en", "Routines and wellness.", "Pocket", "guide."],
        ["ja", "暮らしの習慣と健康。", "ポケット", "ガイド。"],
        ["zh-TW", "生活習慣與健康。", "口袋", "指南。"],
      ].map(([lang, line1, accent, rest]) => (
        <div key={lang} lang={lang} className="border-t border-ink/20 pt-4">
          <p className="label-caps mb-4 text-green">{lang}</p>
          <DisplayHeading line1={line1} accent={accent} rest={rest} as="h2" />
        </div>
      ))}
      <SectionHeading
        kicker="Archive"
        title="최근 발행 글"
        viewAllHref="/ko/articles"
        viewAllLabel="모두 보기"
      />
    </div>
  ),
};
