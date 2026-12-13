import { addons } from "storybook/manager-api";
import { create } from "storybook/theming";

addons.setConfig({
  theme: create({
    base: "light",
    brandTitle: "POKIT Web Design System",
    brandUrl: "./index.html",
    brandTarget: "_self",
    brandImage: "./pokit-wordmark.svg",
    colorPrimary: "#356668",
    colorSecondary: "#356668",
    appBg: "#f4f5f3",
    appContentBg: "#ffffff",
    appPreviewBg: "#f0f0f0",
    barBg: "#fafbf9",
    barTextColor: "#404848",
    barSelectedColor: "#356668",
    textColor: "#181a2e",
    textMutedColor: "#545961",
    fontBase: '"Hanken Grotesk", "Apple SD Gothic Neo", system-ui, sans-serif',
    appBorderColor: "#d9deda",
    appBorderRadius: 8,
  }),
  sidebar: { showRoots: true },
});
