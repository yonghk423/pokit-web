import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Foundations } from "./foundations";

const meta = {
  title: "기본 스타일/디자인 토큰",
  id: "pokit-tokens",
  component: Foundations,
} satisfies Meta<typeof Foundations>;
export default meta;
export const Tokens: StoryObj<typeof meta> = {
  name: "색상 · 글꼴 · 화면 기준",
};
