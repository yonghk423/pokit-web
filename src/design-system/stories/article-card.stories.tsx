import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { ArticleCard } from "@/components/article-card";
import { catalog } from "../catalog";
import { articles, categoryLabels } from "./fixtures";

const meta = {
  title: "컴포넌트/편집/글 카드",
  component: ArticleCard,
  args: {
    article: articles[0],
    categoryLabels,
    locale: "ko",
    variant: "vertical",
    hideImage: false,
    inRail: false,
  },
  argTypes: {
    variant: {
      description: "카드 형식",
      options: ["feature", "vertical", "compact", "mini"],
      control: "select",
    },
    hideImage: { description: "표지 숨김", control: "boolean" },
    inRail: { description: "목록 구분선", control: "boolean" },
  },
  decorators: [
    (Story) => (
      <div className="max-w-lg">
        <Story />
      </div>
    ),
  ],
  parameters: {
    controls: { include: ["variant", "hideImage", "inRail"] },
    docs: {
      description: {
        component:
          catalog.ArticleCard[1] +
          " 홈 대표 콘텐츠에는 feature, 카드 모음에는 vertical, 좁은 열에는 compact 또는 mini를 사용합니다.",
      },
    },
  },
} satisfies Meta<typeof ArticleCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Feature: Story = { name: "대표 글", args: { variant: "feature" } };
export const Vertical: Story = { name: "세로형" };
export const Compact: Story = { name: "간결형", args: { variant: "compact" } };
export const Mini: Story = { name: "소형", args: { variant: "mini" } };
export const Fallback: Story = {
  name: "표지 데이터 없음",
  args: { article: articles[1] },
};
export const LongTitle: Story = {
  name: "긴 제목과 설명",
  args: {
    variant: "feature",
    article: {
      ...articles[0],
      title:
        "하루를 마치고 나서도 머릿속에 남아 있는 할 일을 내일 아침에 다시 찾으려면?",
      description:
        "책상에 앉은 뒤 가장 먼저 해야 할 일을 기억하려고 몇 가지 단서를 남겨 보았습니다. 사진 한 장과 짧은 기록으로 일과를 마감해 보세요.",
    },
  },
};
export const NoDate: Story = {
  name: "날짜와 표지 생략",
  args: {
    variant: "mini",
    hideImage: true,
    article: { ...articles[2], publishedAt: undefined },
  },
};
