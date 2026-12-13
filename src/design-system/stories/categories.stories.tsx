import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { ArticlesArchiveSections } from "@/components/articles-archive-sections";
import { archive, categoryLabels } from "./fixtures";
const meta = {
  id: "pokit-categories",
  title: "컴포넌트/탐색/분류 탭",
  component: ArticlesArchiveSections,
  args: {
    ...archive,
    categoryLabels,
    categoriesAria: "카테고리",
    sort: "newest",
  },
  parameters: { controls: { include: ["q", "sort", "category"] } },
  argTypes: {
    category: {
      control: "select",
      options: ["", "Weekly", "Routine", "Commute", "Sleep", "Wellness"],
    },
    sort: { control: "radio", options: ["newest", "oldest"] },
    q: { control: "text" },
  },
} satisfies Meta<typeof ArticlesArchiveSections>;
export default meta;
type Story = StoryObj<typeof meta>;
export const All: Story = { name: "전체" };
export const Selected: Story = {
  name: "검색 및 정렬 유지",
  args: { category: "Routine", q: "독서", sort: "oldest" },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("link", { current: "page" }),
    ).toHaveTextContent("루틴");
    const url = new URL(
      canvas.getByRole<HTMLAnchorElement>("link", { name: "공간" }).href,
    );
    await expect(Object.fromEntries(url.searchParams)).toEqual({
      section: "space",
      q: "독서",
      sort: "oldest",
    });
  },
};
export const Space: Story = { name: "공간 섹션", args: { section: "space" } };
export const Legacy: Story = {
  name: "이전 분류값 Radio",
  args: { category: "Radio" },
};
