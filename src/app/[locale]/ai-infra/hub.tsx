import Link from "next/link";
import { features } from "@/lib/ai/reviews";
import { catalog } from "@/design-system/catalog";
import { PillButton } from "@/components/pill-button";
import { Icon } from "./artwork";
import s from "./workspace.module.css";

export function Hub({
  route,
  children,
  copy,
}: {
  route: string;
  children: React.ReactNode;
  copy: (url: string) => void;
}) {
  const general = route === "general";
  const design = route.endsWith("-design");
  const f =
    features.find(
      (item) => route === item.id || route === item.id + "-design",
    ) ?? features[0];
  const story = "pokit-components--" + f.story;
  const [label] = catalog[f.component];
  const hash = "#review=" + f.id;
  return (
    <div className={s.hub}>
      <header className={s.intro}>
        <h1>POKIT Web</h1>
        <p>
          화면 요소를 선택해 기능과 디자인을 확인하고 의견을 남겨 주세요. AI가
          내용을 정리하면 n8n이 운영팀 Slack으로 전달합니다.
        </p>
      </header>
      <div className={s.board}>
        <nav aria-label="서비스 기능" className={s.index}>
          {features.map((item, i) => (
            <a
              key={item.id}
              href={"#review=" + item.id + (design ? "-design" : "")}
              aria-current={!general && item === f ? "page" : undefined}
            >
              <small>0{i + 1}</small>
              {item.title}
              <Icon name="next" />
            </a>
          ))}
          <a href="#review=general" aria-current={general ? "page" : undefined}>
            <small>+</small>기타·새 기능
            <Icon name="next" />
          </a>
        </nav>
        <section
          className={s.review}
          aria-label={general ? "기타·새 기능" : f.title}
        >
          <div className={s.reviewTitle}>
            <h2 className={s.title}>{general ? "기타·새 기능" : f.title}</h2>
            <PillButton
              onClick={() =>
                copy(
                  location.origin +
                    location.pathname +
                    (general ? "#review=general" : hash) +
                    (design ? "-design" : ""),
                )
              }
            >
              링크 복사
            </PillButton>
          </div>
          {!general && (
            <>
              <p>{f.summary}</p>
              {process.env.NEXT_PUBLIC_LOCAL_STORYBOOK === "1" && (
                <>
                  <iframe
                    key={story}
                    className={s.demo}
                    title={label + " 디자인 예시"}
                    src={
                      "/storybook/iframe.html?id=" + story + "&viewMode=story"
                    }
                  />
                  <a
                    className={s.inlineLink}
                    href={"/storybook/index.html?path=/story/" + story}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Storybook에서 크게 보기 ↗
                  </a>
                </>
              )}
            </>
          )}
          {children}
        </section>
      </div>
      <footer className={s.library}>
        <nav aria-label="기획 도구">
          <a href="#planning">AI 기획서</a>
          <Link href="/ko/ai-infra/design-system">디자인 시스템 ↗</Link>
          <Link href="/ko/ai-infra/marketplace">Codex 스킬 설치</Link>
          <Link href="/ko/ai-infra/admin">의견 관리 · 운영자</Link>
        </nav>
        <details>
          <summary>AI 정리와 Slack 전송 방식</summary>
          <p>
            건의 본문과 대상을 OpenAI에 보내 제목, 현재 문제, 개선 요청, 기대
            효과로 정리합니다. 원문과 정리본은 Supabase에 저장합니다. AI 사용
            한도에 도달하거나 정리에 실패하면 원문만 전달합니다.
          </p>
          <p>
            n8n이 5분마다 대기 중인 글을 한 건씩 처리합니다. 운영팀은 비공개
            Slack 채널에서 원문과 정리본을 함께 확인합니다.
          </p>
        </details>
      </footer>
    </div>
  );
}
