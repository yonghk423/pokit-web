import type { Metadata } from "next";
import localFont from "next/font/local";
import { workspaceConfig } from "@/lib/ai/store";
import { Workspace } from "./workspace";

export const metadata: Metadata = {
  title: "AI Workspace · 기능 기획서",
  description:
    "웹 기능 아이디어로 기획서를 만들고 화면 흐름, 디자인 시스템과 QA 항목을 함께 검토하세요.",
  other: {},
  robots: { index: false, follow: false },
};
const pretendard = localFont({
  src: "../../../fonts/PretendardVariable.woff2",
  weight: "100 900",
  display: "swap",
});

export default function Page() {
  const { live, store } = workspaceConfig();
  return (
    <div lang="ko" className={pretendard.className}>
      <Workspace live={live} store={store} />
    </div>
  );
}
