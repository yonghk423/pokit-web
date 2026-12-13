import s from "./workspace.module.css";
import type { Metadata } from "next";
import { workspaceConfig } from "@/lib/ai/store";
import { Workspace } from "./workspace";

export const metadata: Metadata = {
  title: "AI Infra · 웹 서비스 개선 건의",
  description:
    "POKIT 웹 기능과 디자인 개선을 건의하거나 AI 기획서를 작성합니다.",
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
