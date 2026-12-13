import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { SiteFooter } from "@/components/site-footer";
import messages from "@/i18n/messages/ko/common.json";
import en from "@/i18n/messages/en/common.json";
const meta = {
  title: "컴포넌트/탐색/사이트 푸터",
  id: "pokit-footer",
  component: SiteFooter,
  args: { messages, locale: "ko" },
  parameters: {
    layout: "fullscreen",
    controls: { disable: true },
    nextjs: { navigation: { pathname: "/ko" } },
  },
} satisfies Meta<typeof SiteFooter>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Home: Story = { name: "홈 · 한국어" };
export const English: Story = {
  name: "영어",
  args: { messages: en, locale: "en" },
  parameters: { nextjs: { navigation: { pathname: "/en" } } },
};
export const Intro: Story = {
  name: "소개 페이지",
  parameters: { nextjs: { navigation: { pathname: "/ko/app" } } },
};
