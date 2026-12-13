import type { Metadata } from "next";
import { PillLink } from "@/components/pill-button";
import { cn, monoContainer } from "@/lib/cn";
import manifest from "../../../../../plugins/web-brief/.codex-plugin/plugin.json";
import { Command } from "./command";

export const metadata: Metadata = {
  title: "Web Brief 설치 및 업데이트 · POKIT 웹 마켓플레이스",
  description: manifest.description,
  other: {},
};

const { repository, version } = manifest;
const install =
  "codex plugin add web-brief@pokit-web\ncodex plugin list --marketplace pokit-web";
const source =
  "codex plugin marketplace add " +
  repository +
  ".git --ref develop --sparse .agents/plugins --sparse plugins/web-brief";
const section = "space-y-4 border-t border-ink/15 py-7";
const link = "font-semibold underline underline-offset-4";

export default function Marketplace() {
  return (
    <main
      lang="ko"
      className={cn(
        monoContainer,
        "max-w-3xl py-10 leading-7 break-keep sm:py-14",
      )}
    >
      <header className="space-y-4 pb-8">
        <nav aria-label="기획 도구" className="flex flex-wrap gap-3">
          <PillLink href="/ko/ai-infra">AI Infra</PillLink>
          <PillLink
            href="/storybook"
            prefetch={false}
            target="_blank"
            rel="noopener noreferrer"
          >
            Storybook 열기
          </PillLink>
        </nav>
        <p className="pt-4 text-sm font-semibold text-green">
          POKIT 웹 마켓플레이스 · Codex 플러그인
        </p>
        <h1 className="text-4xl font-semibold tracking-tight">
          Web Brief <span className="text-base text-muted">v{version}</span>
        </h1>
        <p>
          Codex가 현재 프로젝트의 화면과 디자인 시스템을 읽고 기능 기획서,
          재사용할 컴포넌트, 추가 개발 항목과 QA 체크리스트를 작성합니다.
        </p>
        <p className="text-muted">
          기획서 작성과 검토만 필요하다면 설치 없이 웹에서 시작하세요. 공유
          링크를 받은 사람도 의견을 보낼 수 있습니다.
        </p>
        <PillLink href="/ko/ai-infra#brief=sample.search">
          웹에서 예시 보기
        </PillLink>
      </header>
      <section className={section}>
        <h2 className="text-xl font-semibold">1. Codex에 설치</h2>
        <p>
          Git과 플러그인을 지원하는 Codex CLI가 필요합니다. 아래 명령을
          터미널에서 실행하면 GitHub의 POKIT 목록을 추가하고 Web Brief를
          설치합니다.
        </p>
        <Command label="설치 명령" value={source + "\n" + install} />
        <p className="text-sm text-muted">
          목록에 <code>installed, enabled</code>와 버전 {version}이 표시되면
          설치가 완료됩니다. 이미 pokit-web 목록이 있다면 아래 업데이트 방법을
          확인하세요.
        </p>
      </section>
      <section className={section}>
        <h2 className="text-xl font-semibold">2. 작업할 프로젝트에서 사용</h2>
        <p>
          Codex에서 해당 웹 프로젝트를 열고 새 대화에 아래 요청을 붙여 넣으세요.
        </p>
        <Command
          label="예시 요청"
          value="$web-brief 글을 저장하고 다시 읽는 기능을 기획해 줘. 기존 컴포넌트와 새 작업을 구분하고 저장 실패 시 복구 방법을 포함해 줘."
        />
        <p>
          POKIT에서 결과를 검토하려면 AI Infra에서 ‘AI 기획서’를 선택하고 ‘Codex
          및 디자인 자료’를 펼치세요. ‘Codex에서 작성한 기획서 가져오기’에서
          요청문을 복사해 <code>$web-brief</code> 뒤에 붙여 넣으세요. 응답을
          확인하고 JSON을 직접 가져옵니다.
        </p>
        <p className="text-sm text-muted">
          이 스킬은 POKIT으로 코드를 자동 전송하지 않습니다. Codex에는 사용 중인
          계정의 데이터 처리 설정이 적용됩니다. 공유 전에는 기밀 정보와
          개인정보를 제거하세요.
        </p>
      </section>
      <section className={section}>
        <h2 className="text-xl font-semibold">3. 버전 관리</h2>
        <p>
          GitHub로 설치한 경우 다음 명령으로 목록을 갱신하고 최신 버전을
          설치하세요.
        </p>
        <Command
          label="업데이트 명령"
          value={"codex plugin marketplace upgrade pokit-web\n" + install}
        />
        <details className="space-y-4 border-t border-ink/10 pt-4">
          <summary className="cursor-pointer font-semibold">
            ZIP 파일로 설치하기
          </summary>
          <p>
            압축을 풀고 <code>.agents</code>와 <code>plugins</code>가 있는
            폴더에서 실행하세요. 폴더는 계속 보관하고 업데이트할 때 새 ZIP으로
            교체하세요.
          </p>
          <a
            className={link}
            href={
              repository +
              "/releases/download/web-brief-v" +
              version +
              "/web-brief.zip"
            }
            rel="noreferrer"
          >
            Web Brief v{version} 다운로드
          </a>
          <p className="text-sm">
            <a className={link} href="/downloads/web-brief.zip" download>
              GitHub 접속이 어려우면 POKIT에서 직접 받기
            </a>
          </p>
          <Command
            label="ZIP 설치 명령"
            value={'codex plugin marketplace add "$PWD"\n' + install}
          />
        </details>
        <details className="space-y-4 border-t border-ink/10 pt-4">
          <summary className="cursor-pointer font-semibold">
            플러그인 삭제하기
          </summary>
          <Command
            label="삭제 명령"
            value="codex plugin remove web-brief@pokit-web"
          />
          <p>
            목록까지 제거하려면 다른 플러그인이 없는지 확인한 후{" "}
            <code>codex plugin marketplace remove pokit-web</code>을 실행하세요.
          </p>
        </details>
        <div className="flex flex-wrap gap-5 pt-3 text-sm">
          <a
            className={link}
            href={repository + "/tree/develop/plugins/web-brief"}
          >
            소스 확인
          </a>
          <a
            className={link}
            href={repository + "/blob/develop/docs/web-brief-install.md"}
          >
            버전별 변경 이력
          </a>
          <a className={link} href={repository + "/issues"}>
            문제 신고
          </a>
        </div>
      </section>
    </main>
  );
}
