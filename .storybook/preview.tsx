import { ComponentDocs } from "../src/design-system/docs-page";
import { addons } from "storybook/preview-api";
import type { Preview } from "@storybook/nextjs-vite";
import { fontVariables } from "../src/lib/fonts";
import "../src/app/globals.css";

// Match the locale layout. CSS theme font aliases resolve on the root element.
if (typeof document !== "undefined") {
  document.documentElement.classList.add(
    ...fontVariables.split(/\s+/).filter(Boolean),
  );
  document.documentElement.lang = "ko";
}

const browserTest =
  typeof window !== "undefined" &&
  new URLSearchParams(location.search).get("pokitTest") === "1";

const preview: Preview = {
  // Playwright runs axe after fonts settle. Only one audit can run at a time.
  initialGlobals: { a11y: { manual: browserTest } },
  decorators: [
    (Story) => (
      <div lang="ko" className={fontVariables + " font-sans"}>
        <Story />
      </div>
    ),
  ],
  tags: ["autodocs"],
  parameters: {
    docs: { page: ComponentDocs },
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
        beforeArchive: {
          name: "한 열 끝 · 559px",
          styles: { width: "559px", height: "900px" },
          type: "mobile",
        },
        archive: {
          name: "두 열 시작 · 560px",
          styles: { width: "560px", height: "900px" },
          type: "tablet",
        },
        tablet: {
          name: "태블릿 · 768px",
          styles: { width: "768px", height: "1024px" },
          type: "tablet",
        },
        beforeNav: {
          name: "두 열 끝 · 899px",
          styles: { width: "899px", height: "1024px" },
          type: "tablet",
        },
        nav: {
          name: "네 열 시작 · 900px",
          styles: { width: "900px", height: "1024px" },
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
          ["디자인 토큰", "타이포그래피", "레이아웃", "상태와 동작"],
          "화면 패턴",
          "컴포넌트",
          ["입력 및 작업", "탐색", "목록", "편집", "피드백"],
        ],
      },
    },
  },
};

export default preview;

// Expose completion only for the isolated browser checks, including async play tests.
if (browserTest) {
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

if (typeof window !== "undefined") {
  void import("./ui-pin").then(({ connectUiPins }) => {
    const bridge = connectUiPins("storybook");
    if (!bridge) return;
    const { ready } = bridge;
    const channel = addons.getChannel();
    channel.on("storyRendered", ready);
    channel.on("docsRendered", ready);
    ready();
  });
}
