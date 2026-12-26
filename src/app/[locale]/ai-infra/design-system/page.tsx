import type { Metadata } from "next";
import Link from "next/link";
import { catalog } from "@/design-system/catalog";
import { examples } from "@/design-system/examples";
import { Foundations } from "@/design-system/foundations";
import { cn, monoContainer } from "@/lib/cn";
import { Adoption } from "./adoption";
import { TokenFlow } from "./token-flow";
import { colors, proposalFor, type Color } from "@/design-system/impact";
import styles from "./token-flow.module.css";

export const metadata: Metadata = {
  title: "POKIT 웹 디자인 시스템",
  description: "POKIT 웹의 색상, 글꼴, 화면 기준과 재사용 컴포넌트입니다.",
  other: {},
};

export default async function DesignSystemPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { token, hex } = await searchParams;
  const initial =
    typeof token === "string" && Object.hasOwn(colors, token)
      ? (token as Color)
      : "button-surface";
  const proposal = proposalFor(initial, hex);
  return (
    <main lang="ko" className={cn(monoContainer, styles.page)}>
      <header className={styles.header}>
        <Link className={styles.logo} href="/ko">
          POKIT
        </Link>
        <nav aria-label="디자인 도구">
          <a href="#adoption">개발 협업</a>
          <a href="#foundations">기본 스타일</a>
          <a href="#components">컴포넌트</a>
          <a href="/storybook" target="_blank" rel="noreferrer">
            Storybook ↗
          </a>
          <Link href="/ko/ai-infra">UI 피드백 ↗</Link>
        </nav>
      </header>
      <TokenFlow key={initial + hex} initial={initial} proposal={proposal} />
      <Adoption />
      <section
        className="space-y-5 border-t border-ink/15 pt-6"
        aria-labelledby="foundations"
      >
        <div className="flex flex-wrap justify-between gap-3">
          <h2 id="foundations" className="text-xl font-semibold">
            기본 스타일
          </h2>
          <a
            className="text-sm underline underline-offset-4"
            href="/downloads/pokit-web.tokens.json"
            download
          >
            Figma용 디자인 토큰 다운로드 ↓
          </a>
        </div>
        <Foundations />
      </section>
      <section
        className="space-y-6 border-t border-ink/15 pt-6"
        aria-labelledby="components"
      >
        <div className="flex flex-wrap justify-between gap-3">
          <h2 id="components" className="text-xl font-semibold">
            재사용 컴포넌트
          </h2>
          <Link
            className="text-sm underline underline-offset-4"
            href="/ko/ai-infra/marketplace"
          >
            Codex 스킬 설치 ↗
          </Link>
        </div>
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
