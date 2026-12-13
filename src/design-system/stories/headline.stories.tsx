import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { ArticleDisplayTitle } from "@/components/article-display-title";
const meta = {
  title: "컴포넌트/편집/글 제목과 태그",
  id: "pokit-headline",
  component: ArticleDisplayTitle,
  args: {
    locale: "ko",
    category: "Routine",
    title: "책상 위에 오늘 읽을 책 한 권 남기기",
    tone: "default",
    as: "h2",
  },
  parameters: { controls: { include: ["category", "title", "tone", "as"] } },
  render: (args) => (
    <div
      className={
        args.tone === "onDark" ? "rounded-xl bg-ink p-6 text-white" : "p-6"
      }
    >
      <ArticleDisplayTitle
        {...args}
        className="text-2xl font-bold leading-tight"
      />
    </div>
  ),
} satisfies Meta<typeof ArticleDisplayTitle>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = { name: "루틴 태그" };
export const Dark: Story = {
  name: "어두운 배경",
  args: {
    tone: "onDark",
    category: "Sleep",
    title: "잠들기 전에는 조명을 낮춰요",
  },
};
export const Long: Story = {
  name: "긴 제목 · 검색용 접미사",
  args: {
    title:
      "주말에 읽고 싶은 글을 모아 두고 월요일 아침에 한 편씩 다시 꺼내 읽는 방법 — 일상 웰니스 루틴",
  },
};
