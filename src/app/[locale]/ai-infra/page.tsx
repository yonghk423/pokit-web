import s from "./workspace.module.css";
import type { Metadata } from "next";
import { workspaceConfig } from "@/lib/ai/store";
import { Workspace } from "./workspace";

export const metadata: Metadata = {
  title: "AI Infra · Storybook 및 피드백",
  description:
    "POKIT 웹의 기능과 디자인을 보고 의견을 남기면 AI가 정리해 운영팀에 전달합니다.",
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
