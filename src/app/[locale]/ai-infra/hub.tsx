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
  const [label, description] = catalog[f.component];
  const hash = "#review=" + f.id;
  return (
    <div className={s.hub}>
      <header className={s.intro}>
        <h1>웹 서비스 개선 건의</h1>
        <p>
          POKIT 웹을 사용하면서 불편했던 점이나 필요한 기능을 알려 주세요. 건의
          내용은 운영팀의 비공개 Slack 채널에도 전달됩니다.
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
              <nav className={s.switcher} aria-label="검토 대상">
                <a href={hash} aria-current={!design ? "page" : undefined}>
                  기능 개선
                </a>
                <a
                  href={hash + "-design"}
                  aria-current={design ? "page" : undefined}
                >
                  디자인 개선
                </a>
              </nav>
            </>
          )}
          {design && (
            <details className={s.resources}>
              <summary>{label} 디자인 참고</summary>
              <>
                <h3>{label}</h3>
                <p>{description}</p>
                <iframe
                  key={story}
                  className={s.demo}
                  title={label + " 디자인 예시"}
                  src={"/storybook/iframe.html?id=" + story + "&viewMode=story"}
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
            </details>
          )}
          {children}
        </section>
      </div>
      <footer className={s.library}>
        <nav aria-label="기획 도구">
          <Link href="/ko/ai-infra/design-system">디자인 시스템 ↗</Link>
          <a href="/storybook" target="_blank" rel="noopener noreferrer">
            Storybook
          </a>
          <Link href="/ko/ai-infra/marketplace">Codex 스킬 설치</Link>
          <Link href="/ko/ai-infra/admin">의견 관리 · 운영자</Link>
        </nav>
        <details>
          <summary>변경 이력</summary>
          <p>
            2026.12.13 · 기능과 디자인을 구분해 공유하고 의견을 접수할 수
            있습니다. 운영자는 접수, 검토 중, 처리 완료로 상태를 관리합니다.
          </p>
          <p>
            2026.12.13 · 기획서 작성 화면에 다크 모드와 공유 문서 안내를
            추가했습니다.
          </p>
        </details>
        <details>
          <summary>연동 서비스와 데이터 처리</summary>
          <p>
            기획서를 AI로 생성하면 요구사항이 OpenAI로 전송됩니다. Codex용 Web
            Brief는 기획서 작성을 돕고 MCP 도구는 공개된 디자인 정보를
            조회합니다.
          </p>
          <p>
            건의는 Supabase에 저장되고 대상, 직군, 본문이 운영팀의 비공개 Slack
            채널에 공유됩니다. 기획서 평가 의견의 본문은 공유하지 않습니다. 전송
            실패 시 n8n이 재시도를 요청합니다.
          </p>
        </details>
      </footer>
    </div>
  );
}
