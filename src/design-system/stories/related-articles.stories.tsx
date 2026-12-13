import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { RelatedArticles } from "@/components/related-articles";
import { catalog } from "../catalog";
import { archiveHref, articles, categoryLabels } from "./fixtures";

const meta = {
  title: "컴포넌트/편집/관련 글 모음",
  component: RelatedArticles,
  args: {
    related: {
      articles,
      label: "이번 주",
      viewAllHref: archiveHref + "?category=Weekly",
    },
    locale: "ko",
    categoryLabels,
    heading: "관련 글",
    viewMoreLabel: "모두 보기",
  },
  argTypes: {
    heading: { description: "관련 글 제목", control: "text" },
    viewMoreLabel: { description: "이동 링크 라벨", control: "text" },
  },
  parameters: {
    controls: { include: ["heading", "viewMoreLabel"] },
    docs: {
      description: {
        component:
          catalog.RelatedArticles[1] +
          " 현재 글 상세 하단에서 같은 주제의 글을 안내합니다.",
      },
    },
  },
} satisfies Meta<typeof RelatedArticles>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Grid: Story = { name: "관련 글 여러 건" };
export const Single: Story = {
  name: "관련 글 한 건",
  args: {
    related: {
      articles: [articles[1]],
      label: "이번 주",
      viewAllHref: archiveHref + "?category=Weekly",
    },
  },
};
