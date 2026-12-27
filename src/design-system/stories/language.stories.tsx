import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";
import { LanguageSwitcher } from "@/components/language-switcher";
import { labels } from "./site";
const meta = {
  title: "컴포넌트/탐색/언어 전환",
  id: "pokit-language",
  component: LanguageSwitcher,
  args: { labels, locale: "ko", dropdown: false },
  parameters: {
    nextjs: { navigation: { pathname: "/ko/articles" } },
    controls: { include: ["locale", "dropdown"] },
  },
  argTypes: {
    locale: { control: "select", options: ["ko", "en", "ja", "zh-TW"] },
  },
} satisfies Meta<typeof LanguageSwitcher>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Inline: Story = {
  name: "가로 목록",
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "한국어" })).toHaveAttribute(
      "aria-current",
      "true",
    );
    await expect(canvas.getByRole("link", { name: "日本語" })).toHaveAttribute(
      "href",
      "/ja/articles",
    );
  },
};

export const NativeSelect: Story = {
  name: "웹뷰 · 기기 언어 선택 목록",
  args: { dropdown: true, onLocaleChange: fn() },
  play: async ({ canvas, args, userEvent }) => {
    const select = canvas.getByRole("combobox", { name: labels.label });
    await expect(select).toHaveValue("ko");
    await userEvent.selectOptions(select, "zh-TW");
    await expect(args.onLocaleChange).toHaveBeenCalledWith("zh-TW");
  },
};
export const Menu: Story = {
  name: "드롭다운 · 닫기",
  args: { dropdown: true },
  render: (args) => (
    <div className="flex justify-end">
      <LanguageSwitcher {...args} />
    </div>
  ),
  play: async ({ canvas, userEvent }) => {
    const button = canvas.getByRole("button");
    await userEvent.click(button);
    await expect(canvas.getByRole("link", { name: "English" })).toBeVisible();
    await userEvent.keyboard("{Escape}");
  },
};
export const Chinese: Story = {
  name: "번체 중국어 선택",
  args: { locale: "zh-TW" },
};

export const InPlace: Story = {
  name: "빌리지 · 화면 유지",
  args: { onLocaleChange: fn() },
  play: async ({ canvas, args, userEvent }) => {
    await expect(
      canvas.getByRole("button", { pressed: true }),
    ).toHaveTextContent("한국어");
    await userEvent.click(canvas.getByRole("button", { name: "日本語" }));
    await expect(args.onLocaleChange).toHaveBeenCalledWith("ja");
  },
};
