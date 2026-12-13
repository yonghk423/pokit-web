import s from "./workspace.module.css";
import type { Metadata } from "next";
import { workspaceConfig } from "@/lib/ai/store";
import { Workspace } from "./workspace";

export const metadata: Metadata = {
  title: "AI Infra · 웹 기능 및 디자인 검토",
  description:
    "POKIT 웹의 기능을 체험하고 디자인을 검토한 뒤 개선 의견을 보내거나 AI 기획서를 작성합니다.",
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
