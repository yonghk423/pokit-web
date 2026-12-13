import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { ArticleArchiveListItem } from "@/components/article-archive-list-item";
import { catalog } from "../catalog";
import { articles, categoryLabels } from "./fixtures";

const meta = {
  title: "컴포넌트/편집/글 목록 행",
  component: ArticleArchiveListItem,
  args: { article: articles[0], locale: "ko", categoryLabels },
  decorators: [
    (Story) => (
      <ul className="max-w-2xl">
        <Story />
      </ul>
    ),
  ],
  parameters: {
    controls: { disable: true },
    docs: {
      description: {
        component:
          catalog.ArticleArchiveListItem[1] +
          " 목록 안에서 한 항목으로 사용합니다.",
      },
    },
  },
} satisfies Meta<typeof ArticleArchiveListItem>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: "표지가 있는 글" };
export const NoCover: Story = {
  name: "표지가 없는 글",
  args: { article: articles[1] },
};
export const Mobile: Story = {
  name: "모바일 390px",
  globals: { viewport: { value: "mobile", isRotated: false } },
};
