import s from "./workspace.module.css";
import type { Metadata } from "next";
import { workspaceConfig } from "@/lib/ai/store";
import { Workspace } from "./workspace";

export const metadata: Metadata = {
  title: "AI Infra · 웹 기능 기획서 생성 및 검토",
  description:
    "POKIT 웹의 요구사항과 디자인 시스템을 바탕으로 기능 기획서를 생성하고 화면 구성, 컴포넌트, QA 항목을 검토합니다.",
  other: {},
  robots: { index: false, follow: false },
};
export default function Page() {
  const { live, store } = workspaceConfig();
  return (
    <div lang="ko" className={s.scope}>
      <Workspace live={live} store={store} />
    </div>
  );
}
