import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { ArticlesArchiveView } from "@/components/articles-archive-view";
import { categoryLabels, archiveHref } from "./fixtures";
import { feed, viewLabels } from "./site";

const meta = {
  id: "pokit-view",
  title: "컴포넌트/목록/정렬과 보기 전환",
  component: ArticlesArchiveView,
  args: {
    articles: feed.slice(0, 4),
    locale: "ko",
    categoryLabels,
    labels: viewLabels,
    sort: "newest",
    newestHref: archiveHref,
    oldestHref: archiveHref + "?sort=oldest",
    storageKey: "pokit-storybook-view",
  },
  parameters: { controls: { include: ["sort"] } },
  argTypes: {
    sort: {
      control: "radio",
      options: ["newest", "oldest"],
      description: "URL에 있는 정렬 기준",
    },
  },
} satisfies Meta<typeof ArticlesArchiveView>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Gallery: Story = {
  name: "갤러리와 리스트",
  play: async ({ canvas, userEvent }) => {
    const grid = canvas.getByRole("button", { name: "갤러리" });
    const list = canvas.getByRole("button", { name: "리스트" });
    const original = grid.getAttribute("aria-pressed") === "true" ? grid : list;
    await userEvent.click(list);
    await expect(list).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.getAllByRole("listitem")).toHaveLength(4);
    await userEvent.click(grid);
    await expect(canvas.getAllByRole("article")).toHaveLength(4);
    await userEvent.click(original);
  },
};
export const Oldest: Story = {
  name: "오래된순",
  args: { sort: "oldest", articles: feed.slice(0, 4).reverse() },
};
