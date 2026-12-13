import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { ArticleSectionCarousel } from "@/components/article-section-carousel";
import { feed } from "./site";
import { categoryLabels } from "./fixtures";
const meta = {
  id: "pokit-carousel",
  title: "컴포넌트/목록/카드 캐러셀",
  component: ArticleSectionCarousel,
  args: {
    articles: feed,
    locale: "ko",
    categoryLabels,
    ariaLabel: "이번 주 이야기",
    layout: "grid",
    columns: 4,
    variant: "vertical",
    autoPlay: false,
    shuffle: false,
  },
  parameters: {
    controls: {
      include: ["layout", "columns", "variant", "autoPlay", "shuffle"],
    },
  },
} satisfies Meta<typeof ArticleSectionCarousel>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = { name: "4열 · 가로 넘김" };
export const Three: Story = { name: "3열", args: { columns: 3 } };
export const Rail: Story = {
  name: "세로 목록",
  args: { layout: "rail", variant: "compact" },
  decorators: [
    (Story) => (
      <div className="max-w-xl">
        <Story />
      </div>
    ),
  ],
};
export const Short: Story = {
  name: "이동 버튼 생략",
  args: { articles: feed.slice(0, 2) },
};
