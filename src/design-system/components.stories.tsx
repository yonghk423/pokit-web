import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { catalog } from "./catalog";
import { examples } from "./examples";

const meta = {
  title: "컴포넌트/POKIT 웹",
  id: "pokit-components",
} satisfies Meta;
export default meta;

function component(name: keyof typeof catalog): StoryObj<typeof meta> {
  return {
    render: examples[name],
    parameters: { docs: { description: { story: catalog[name][1] } } },
  };
}

export const PillButton = {
  ...component("PillButton"),
  name: catalog.PillButton[0],
};
export const ArticleCard = {
  ...component("ArticleCard"),
  name: catalog.ArticleCard[0],
};
export const ArchiveListItem = {
  ...component("ArticleArchiveListItem"),
  name: catalog.ArticleArchiveListItem[0],
};
export const SectionHeading = {
  ...component("SectionHeading"),
  name: catalog.SectionHeading[0],
};
export const ArchiveSearch = {
  ...component("ArticlesArchiveSearch"),
  name: catalog.ArticlesArchiveSearch[0],
};
export const Pagination = {
  ...component("ArticlePagination"),
  name: catalog.ArticlePagination[0],
};
export const RelatedArticles = {
  ...component("RelatedArticles"),
  name: catalog.RelatedArticles[0],
};
export const WeeklyBrief = {
  ...component("WellnessNewsDigest"),
  name: catalog.WellnessNewsDigest[0],
};
