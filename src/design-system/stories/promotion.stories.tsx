import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { AppPromotion } from "@/components/app-promotion";
const meta = {
  id: "pokit-promotion",
  title: "컴포넌트/편집/웹 프로모션 배너",
  component: AppPromotion,
  args: { locale: "ko", placement: "archive" },
  argTypes: {
    locale: { control: "select", options: ["ko", "en", "ja", "zh-TW"] },
  },
} satisfies Meta<typeof AppPromotion>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Archive: Story = {
  name: "모든 이야기",
  parameters: { nextjs: { navigation: { pathname: "/ko/articles" } } },
};
export const Article: Story = {
  name: "본문 너비",
  args: { placement: "article" },
  decorators: [
    (Story) => (
      <div className="mx-auto max-w-2xl">
        <Story />
      </div>
    ),
  ],
};
export const Library: Story = {
  name: "서재 페이지 · 영문",
  args: { placement: "library", locale: "en" },
};
