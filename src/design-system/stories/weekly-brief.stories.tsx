import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { WellnessNewsDigest } from "@/components/wellness-news-digest";
import { catalog } from "../catalog";
import { archiveHref, digest } from "./fixtures";

const meta = {
  title: "컴포넌트/편집/주간 브리핑",
  component: WellnessNewsDigest,
  args: {
    digest,
    locale: "ko",
    kicker: "BRIEFING",
    sourceLabel: "출처",
    readSourceLabel: "원문 보기",
  },
  argTypes: {
    maxItems: {
      description: "최대 항목 수",
      control: { type: "number", min: 1, max: 3, step: 1 },
    },
    showExtras: { description: "편집자 노트와 관련 글", control: "boolean" },
  },
  parameters: {
    controls: { include: ["maxItems", "showExtras"] },
    docs: {
      description: {
        component:
          catalog.WellnessNewsDigest[1] +
          " 전체 브리핑에서는 편집자 노트와 관련 글을 함께 표시할 수 있습니다.",
      },
    },
  },
} satisfies Meta<typeof WellnessNewsDigest>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Home: Story = {
  name: "홈 요약",
  args: { maxItems: 1, viewAllHref: archiveHref, viewAllLabel: "모두 보기" },
};
export const Full: Story = {
  name: "전체 브리핑",
  args: {
    showExtras: true,
    editorNoteLabel: "편집자 노트",
    relatedLabel: "관련 글",
  },
};
export const Empty: Story = {
  name: "발행 항목 없음",
  args: { digest: { ...digest, items: [] } },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryByRole("region", { name: digest.title }),
    ).not.toBeInTheDocument();
  },
};
export const Dedicated: Story = {
  name: "전용 페이지 · 제목과 출처",
  args: {
    ...Full.args,
    titleAs: "h1",
    kicker: "주간 브리핑",
    digest: { ...digest, title: "이번 주 웰니스 브리핑" },
  },
};
