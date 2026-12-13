import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { DisplayHeading } from "@/components/display-heading";
const meta = {
  id: "pokit-display",
  title: "컴포넌트/편집/대표 제목",
  component: DisplayHeading,
  args: {
    line1: "일상 루틴과 웰니스.",
    accent: "포켓",
    rest: "가이드.",
    as: "h1",
  },
  parameters: { controls: { include: ["line1", "accent", "rest", "as"] } },
} satisfies Meta<typeof DisplayHeading>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Home: Story = { name: "홈 제목" };
export const Section: Story = {
  name: "두 번째 제목",
  args: {
    line1: "하루의 장면을",
    accent: "루틴으로",
    rest: "이어 갑니다.",
    as: "h2",
  },
};
export const English: Story = {
  name: "영문 이탤릭",
  args: { line1: "Daily routines.", accent: "Pocket", rest: "guide." },
};
