import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { SiteHeaderNav } from "@/components/site-header-nav";
import { header } from "./site";
const meta = {
  id: "pokit-header",
  title: "컴포넌트/탐색/사이트 헤더",
  component: SiteHeaderNav,
  args: header,
  parameters: {
    layout: "fullscreen",
    controls: { include: ["tagline", "contact", "library"] },
    nextjs: { navigation: { pathname: "/ko" } },
  },
} satisfies Meta<typeof SiteHeaderNav>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = { name: "홈" };
export const Daylight: Story = {
  name: "Daylight 선택",
  parameters: { nextjs: { navigation: { pathname: "/ko/app" } } },
};
export const Library: Story = {
  name: "Library 선택",
  parameters: { nextjs: { navigation: { pathname: "/ko/app/library" } } },
};
export const LibraryInApp: Story = {
  name: "앱 안의 라이브러리",
  args: { initialInApp: true },
  parameters: { nextjs: { navigation: { pathname: "/ko/app/library" } } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Daylight 라이브러리", { exact: true })).toBeVisible();
  },
};
export const Mobile: Story = {
  name: "좁은 화면 · 320px",
  globals: { viewport: { value: "narrow", isRotated: false } },
};
