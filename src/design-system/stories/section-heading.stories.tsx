import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { SectionHeading } from "@/components/section-heading";
import { catalog } from "../catalog";
import { archiveHref } from "./fixtures";

const meta = {
  title: "컴포넌트/편집/섹션 제목",
  component: SectionHeading,
  args: { title: "최근 발행 글" },
  argTypes: {
    title: { description: "제목", control: "text" },
    kicker: { description: "보조 라벨", control: "text" },
    viewAllLabel: { description: "이동 링크 라벨", control: "text" },
  },
  parameters: {
    controls: { include: ["title", "kicker", "viewAllLabel"] },
    docs: {
      description: {
        component:
          catalog.SectionHeading[1] +
          " 페이지 제목 아래에서 콘텐츠 묶음을 구분할 때 사용합니다.",
      },
    },
  },
} satisfies Meta<typeof SectionHeading>;
export default meta;
type Story = StoryObj<typeof meta>;

export const TitleOnly: Story = { name: "제목만 표시" };
export const WithLink: Story = {
  name: "모두 보기 링크 포함",
  args: {
    kicker: "ARCHIVE",
    viewAllHref: archiveHref,
    viewAllLabel: "모두 보기",
  },
};
