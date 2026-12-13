import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import {
  ArticlePreviewBodySkeleton,
  ArticlePreviewSkeleton,
} from "@/components/article-preview-skeleton";
import { ArticleDisplayTitle } from "@/components/article-display-title";
import { expect } from "storybook/test";
const meta = {
  id: "pokit-loading",
  title: "컴포넌트/피드백/글 로딩",
  component: ArticlePreviewSkeleton,
  decorators: [
    (Story) => (
      <div className="mx-auto max-w-xl">
        <Story />
      </div>
    ),
  ],
  parameters: { controls: { disable: true } },
} satisfies Meta<typeof ArticlePreviewSkeleton>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Full: Story = {
  name: "전체 로딩",
  play: async ({ canvasElement }) => {
    await expect(
      canvasElement.querySelector('[aria-busy="true"]'),
    ).toBeInTheDocument();
  },
};
export const Body: Story = {
  name: "제목 유지 · 본문 로딩",
  render: () => (
    <>
      <ArticleDisplayTitle
        as="h2"
        className="mb-6 text-xl font-bold"
        locale="ko"
        title="하루에 한 편씩 읽기"
        category="Routine"
      />
      <ArticlePreviewBodySkeleton />
    </>
  ),
};
