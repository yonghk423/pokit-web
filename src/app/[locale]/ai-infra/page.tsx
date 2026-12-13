import s from "./workspace.module.css";
import type { Metadata } from "next";
import { workspaceConfig } from "@/lib/ai/store";
import { Workspace } from "./workspace";

export const metadata: Metadata = {
  title: "AI Infra · 웹 기능 기획서",
  description:
    "POKIT 웹 디자인 시스템을 바탕으로 기능 기획서를 작성하고 공유합니다.",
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
