import type { StorybookConfig } from "@storybook/nextjs-vite";

const config: StorybookConfig = {
  stories: [
    "../src/design-system/**/*.mdx",
    "../src/design-system/**/*.stories.tsx",
  ],
  addons: ["@storybook/addon-docs", "@storybook/addon-a11y"],
  framework: "@storybook/nextjs-vite",
  // The production output itself lives under public/. Do not copy it back in.
  staticDirs: [
    "./static",
    { from: "../public/icon.png", to: "/icon.png" },
    { from: "../public/apple-logo.png", to: "/apple-logo.png" },
    { from: "../public/daylight/promotion", to: "/daylight/promotion" },
  ],
  core: { disableTelemetry: true },
};

export default config;
