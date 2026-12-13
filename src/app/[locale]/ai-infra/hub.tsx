import Link from "next/link";
import { features } from "@/lib/ai/reviews";
import { catalog } from "@/design-system/catalog";
import { PillButton, PillLink } from "@/components/pill-button";
import { Icon } from "./artwork";
import s from "./workspace.module.css";

export function Hub({
  route,
  feedback,
  copy,
}: {
  route: string;
  feedback: () => void;
  copy: (url: string) => void;
}) {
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
        <h1>웹 기능 및 디자인 검토</h1>
        <p>
          검토할 기능을 선택하고 실제 서비스와 디자인을 확인하세요. 의견은
          선택한 기능 또는 디자인에 연결되어 운영자에게 전달됩니다.
        </p>
      </header>
      <div className={s.board}>
        <nav aria-label="서비스 기능" className={s.index}>
          {features.map((item, i) => (
            <a
              key={item.id}
              href={"#review=" + item.id + (design ? "-design" : "")}
              aria-current={item === f ? "page" : undefined}
            >
              <small>0{i + 1}</small>
              {item.title}
              <Icon name="next" />
            </a>
          ))}
        </nav>
        <section className={s.review} aria-label={f.title}>
          <div className={s.reviewTitle}>
            <h2 className={s.title}>{f.title}</h2>
            <PillButton
              onClick={() =>
                copy(
                  location.origin +
                    location.pathname +
                    hash +
                    (design ? "-design" : ""),
                )
              }
            >
              링크 복사
            </PillButton>
          </div>
          <p>{f.summary}</p>
          <nav className={s.switcher} aria-label="검토 대상">
            <a href={hash} aria-current={!design ? "page" : undefined}>
              기능 체험
            </a>
            <a
              href={hash + "-design"}
              aria-current={design ? "page" : undefined}
            >
              디자인 검토
            </a>
          </nav>
          {design ? (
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
          ) : (
            <>
              <h3>확인할 내용</h3>
              <p>{f.task}</p>
              <PillLink
                className={s.launch}
                href={f.url}
                target="_blank"
                rel="noopener noreferrer"
                prefetch={false}
              >
                실제 서비스 열기 ↗
              </PillLink>
            </>
          )}
          <div className={s.response}>
            <p>
              {design
                ? "글자 크기, 배치, 색상에서 개선할 점을 남겨 주세요."
                : "새 탭에서 사용해 본 뒤 이곳으로 돌아와 의견을 남겨 주세요."}
            </p>
            <PillButton onClick={feedback}>
              {design ? "디자인" : "기능"} 의견 보내기
            </PillButton>
          </div>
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
            제출한 의견은 Supabase에 저장됩니다. Slack에는 평점, 직군, 유형만
            알리며 알림 전송이 실패하면 n8n이 재시도합니다. 의견 본문은 운영자만
            확인합니다.
          </p>
        </details>
      </footer>
    </div>
  );
}
