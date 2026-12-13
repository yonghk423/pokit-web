import type { Metadata } from "next";
import { PillLink } from "@/components/pill-button";
import { catalog } from "@/design-system/catalog";
import { examples } from "@/design-system/examples";
import { Foundations } from "@/design-system/foundations";
import { cn, monoContainer } from "@/lib/cn";

export const metadata: Metadata = {
  title: "POKIT 웹 디자인 시스템",
  description: "POKIT 웹의 색상, 글꼴, 화면 기준과 재사용 컴포넌트입니다.",
  other: {},
};

export default function DesignSystemPage() {
  return (
    <main
      lang="ko"
      className={cn(monoContainer, "max-w-6xl space-y-12 py-10 sm:py-14")}
    >
      <header className="space-y-4">
        <nav className="flex flex-wrap gap-3" aria-label="기획 도구">
          <PillLink href="/ko/ai-infra">AI Infra</PillLink>
          <PillLink
            href="/storybook"
            prefetch={false}
            target="_blank"
            rel="noopener noreferrer"
          >
            Storybook 열기
          </PillLink>
          <PillLink href="/ko/ai-infra/marketplace">Codex 스킬 설치</PillLink>
        </nav>
        <h1 className="text-[clamp(1.5rem,4vw,2.4rem)] font-semibold tracking-tight">
          POKIT 웹 디자인 시스템
        </h1>
        <p className="text-muted">
          기획서에서 기존 요소를 재사용할 때 참고하는 웹 디자인 기준입니다.
        </p>
        <a
          className="text-sm font-semibold underline underline-offset-4"
          href="/downloads/pokit-web.tokens.json"
          download
        >
          Figma용 디자인 토큰 다운로드
        </a>
      </header>
      <section
        className="space-y-5 border-t border-ink/15 pt-6"
        aria-labelledby="foundations"
      >
        <h2 id="foundations" className="text-xl font-semibold">
          기본 스타일
        </h2>
        <Foundations />
      </section>
      <section
        className="space-y-6 border-t border-ink/15 pt-6"
        aria-labelledby="components"
      >
        <h2 id="components" className="text-xl font-semibold">
          재사용 컴포넌트
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {Object.entries(catalog).map(([name, [label, description]]) => {
            const Example = examples[name as keyof typeof examples];
            return (
              <details
                key={name}
                className="min-w-0 rounded-lg border border-ink/15 bg-white/65 p-4 open:md:col-span-2"
              >
                <summary className="cursor-pointer font-semibold">
                  {label}
                </summary>
                <p className="mt-2 text-sm text-muted">{description}</p>
                <div className="mt-6">
                  <Example />
                </div>
              </details>
            );
          })}
        </div>
      </section>
    </main>
  );
}
