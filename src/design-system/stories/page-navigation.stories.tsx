import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { ArticlePagination } from "@/components/article-pagination";
import { catalog } from "../catalog";
import { archive } from "./fixtures";

const meta = {
  title: "컴포넌트/탐색/페이지 이동",
  component: ArticlePagination,
  args: { ...archive, page: 2, totalPages: 4, q: "독서" },
  argTypes: {
    q: { description: "검색어", control: "text" },
    page: {
      description: "현재 페이지",
      control: { type: "number", min: 1, max: 20, step: 1 },
    },
    totalPages: {
      description: "전체 페이지",
      control: { type: "number", min: 1, max: 20, step: 1 },
    },
  },
  parameters: {
    controls: { include: ["page", "totalPages", "q"] },
    docs: {
      description: {
        component:
          catalog.ArticlePagination[1] +
          " 전체 페이지가 하나면 페이지 이동을 표시하지 않습니다.",
      },
    },
  },
  render: ({ page, totalPages, ...args }) => {
    const total = Math.min(20, Math.max(1, Math.floor(totalPages) || 1));
    const current = Math.min(total, Math.max(1, Math.floor(page) || 1));
    return <ArticlePagination {...args} page={current} totalPages={total} />;
  },
} satisfies Meta<typeof ArticlePagination>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Middle: Story = {
  name: "중간 페이지",
  play: async ({ canvasElement }) => {
    const current = canvasElement.querySelector('[aria-current="page"]');
    await expect(current).toHaveTextContent("2");
  },
};
export const First: Story = {
  name: "첫 페이지",
  args: { page: 1 },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryByRole("link", { name: "← 이전" }),
    ).not.toBeInTheDocument();
    await expect(canvas.getByText("← 이전")).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  },
};
export const Last: Story = {
  name: "마지막 페이지",
  args: { page: 4 },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryByRole("link", { name: "다음 →" }),
    ).not.toBeInTheDocument();
    await expect(canvas.getByText("다음 →")).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  },
};
export const Single: Story = {
  name: "한 페이지",
  args: { page: 1, totalPages: 1 },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("navigation")).not.toBeInTheDocument();
  },
};
export const Many: Story = {
  name: "20페이지 · 줄바꿈",
  args: {
    page: 10,
    totalPages: 20,
    q: "기록",
    category: "Routine",
    sort: "oldest",
  },
};
