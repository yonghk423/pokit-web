import { addons } from "storybook/preview-api";
import type { Preview } from "@storybook/nextjs-vite";
import { fontVariables } from "../src/lib/fonts";
import "../src/app/globals.css";

const preview: Preview = {
  decorators: [
    (Story) => (
      <div lang="ko" className={fontVariables + " font-sans"}>
        <Story />
      </div>
    ),
  ],
  tags: ["autodocs"],
  parameters: {
    a11y: { test: "error" },
    viewport: {
      options: {
        narrow: {
          name: "최소 모바일 · 320px",
          styles: { width: "320px", height: "720px" },
          type: "mobile",
        },
        mobile: {
          name: "일반 모바일 · 390px",
          styles: { width: "390px", height: "844px" },
          type: "mobile",
        },
        tablet: {
          name: "태블릿 · 768px",
          styles: { width: "768px", height: "1024px" },
          type: "tablet",
        },
        desktop: {
          name: "데스크톱 · 1440px",
          styles: { width: "1440px", height: "900px" },
          type: "desktop",
        },
      },
    },
    layout: "padded",
    nextjs: { appDirectory: true },
    options: {
      storySort: {
        order: [
          "사용 안내",
          ["시작하기", "빠른 예제"],
          "기본 스타일",
          "컴포넌트",
        ],
      },
    },
  },
};

export default preview;

// Expose completion only for the isolated browser checks, including async play tests.
if (typeof window !== "undefined" && location.search.includes("pokitTest=1")) {
  const channel = addons.getChannel();
  for (const event of ["storyRendered", "docsRendered"]) {
    channel.on(event, () => {
      document.body.dataset.rendered = event;
    });
  }
  for (const event of [
    "playFunctionThrewException",
    "storyErrored",
    "storyThrewException",
  ]) {
    channel.on(event, (error) => {
      document.body.dataset.renderError = error?.message || event;
    });
  }
}
