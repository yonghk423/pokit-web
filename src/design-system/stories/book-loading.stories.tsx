import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { BookLoading } from "@/components/daylight-book";

const meta = {
  id: "pokit-book-loading",
  title: "컴포넌트/피드백/책 로딩",
  component: BookLoading,
  args: { label: "리뷰를 불러오는 중" },
  parameters: { layout: "centered" },
} satisfies Meta<typeof BookLoading>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Reviews: Story = {
  name: "독서 커뮤니티",
  play: async ({ canvas }) => {
    const status = canvas.getByRole("status");
    await expect(status).toHaveTextContent("리뷰를 불러오는 중");
    await expect(status.querySelector('svg[aria-hidden="true"]')).toBeVisible();
  },
};

export const Library: Story = {
  name: "서재",
  args: { label: "책을 불러오고 있어요…" },
};

export const Decorative: Story = {
  name: "상위 영역에서 상태를 알리는 경우",
  args: { label: undefined },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("status")).toBeNull();
  },
};

export const Fullscreen: Story = {
  name: "서재와 빌리지 · 첫 화면",
  args: { fullscreen: true },
  parameters: { layout: "fullscreen" },
  play: async ({ canvas }) => {
    const screen = canvas.getByRole("status");
    await expect(screen).toHaveStyle({ position: "fixed" });
    await expect(screen.querySelector("svg")).toBeVisible();
    await expect(screen.querySelector(".daylight-meter")).toBeVisible();
    await expect(screen.querySelector(".daylight-percent")).toBeVisible();
    await expect(screen.querySelectorAll("animate[attributeName=d]")).toHaveLength(2);
  },
};
