import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { HomeHero } from "@/components/home-hero";
import { SiteHeaderNav } from "@/components/site-header-nav";
import { hero, header, feed } from "./site";
const meta = {
  id: "pokit-home",
  title: "화면 패턴/홈",
  component: HomeHero,
  args: hero,
  parameters: {
    layout: "fullscreen",
    nextjs: { navigation: { pathname: "/ko" } },
    controls: { include: ["line1", "accent", "rest"] },
    docs: {
      description: {
        component:
          "POKIT 홈의 SiteHeaderNav와 HomeHero에 고정한 공개 기사 예시를 연결했습니다. 900px 미만에서는 우측 피드가 대표 글 아래의 가로 목록으로 이동합니다. 대표 글은 표지가 있는 첫 항목을 우선하며, 피드는 최대 여섯 편을 표시합니다.",
      },
    },
  },
  render: (args) => (
    <>
      <SiteHeaderNav {...header} />
      <HomeHero {...args} />
    </>
  ),
} satisfies Meta<typeof HomeHero>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = { name: "대표 글과 피드" };
export const Mobile: Story = {
  name: "모바일 피드",
  globals: { viewport: { value: "mobile", isRotated: false } },
};
export const Single: Story = {
  name: "글 한 편",
  args: { feedArticles: feed.slice(0, 1) },
};
export const WithoutImage: Story = {
  name: "대표 이미지 누락",
  args: { heroArticles: [{ ...feed[0], coverImage: null }] },
};
