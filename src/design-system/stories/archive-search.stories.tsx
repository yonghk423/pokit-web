import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { ArticlesArchiveSearch } from "@/components/articles-archive-search";
import { catalog } from "../catalog";
import en from "@/i18n/messages/en/archive.json";
import ja from "@/i18n/messages/ja/archive.json";
import zh from "@/i18n/messages/zh-TW/archive.json";
import { archive } from "./fixtures";

const meta = {
  title: "컴포넌트/입력 및 작업/검색창",
  component: ArticlesArchiveSearch,
  args: { ...archive, q: "" },
  argTypes: {
    q: { description: "검색어", control: "text" },
    category: { description: "분류", control: "text" },
    section: { description: "섹션", control: "text" },
    sort: {
      description: "정렬",
      options: ["newest", "oldest"],
      control: "select",
    },
  },
  parameters: {
    controls: { include: ["q", "sort", "category", "section"] },
    docs: {
      description: {
        component:
          catalog.ArticlesArchiveSearch[1] +
          " 검색어가 설정된 경우에만 검색 초기화 링크를 표시합니다.",
      },
    },
  },
  render: (args) => <ArticlesArchiveSearch key={args.q} {...args} />,
} satisfies Meta<typeof ArticlesArchiveSearch>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = { name: "검색어 입력 전" };
export const Filtered: Story = {
  name: "검색어와 정렬 조건",
  args: { q: "독서", category: "Routine", sort: "oldest" },
  play: async ({ canvas }) => {
    const search = canvas.getByRole("searchbox", { name: "검색" });
    const reset = canvas.getByRole("link", { name: "검색 초기화" });
    await expect(search).toHaveValue("독서");
    const url = new URL(
      reset.getAttribute("href") ?? "",
      "https://example.com",
    );
    await expect(url.searchParams.get("q")).toBeNull();
    await expect(url.searchParams.get("category")).toBe("Routine");
    await expect(url.searchParams.get("sort")).toBe("oldest");
  },
};

export const Whitespace: Story = {
  name: "공백만 입력",
  args: { q: "   " },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("searchbox")).toHaveValue("");
    await expect(canvas.queryByRole("link")).not.toBeInTheDocument();
  },
};

export const Locales: Story = {
  name: "지원 언어별 검색과 필터 유지",
  parameters: { controls: { disable: true } },
  render: () => (
    <div className="space-y-8">
      {(
        [
          archive,
          { locale: "en", messages: en },
          { locale: "ja", messages: ja },
          { locale: "zh-TW", messages: zh },
        ] as const
      ).map(({ locale, messages }) => (
        <div key={locale} lang={locale}>
          <ArticlesArchiveSearch
            locale={locale}
            messages={messages}
            q="POKIT & 검색 + 2026"
            sort="oldest"
            category="Routine"
            section="Weekly"
          />
        </div>
      ))}
    </div>
  ),
};
