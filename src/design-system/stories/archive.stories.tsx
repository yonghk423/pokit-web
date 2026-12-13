import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { ArticlesArchiveSections } from "@/components/articles-archive-sections";
import { ArticlesArchiveView } from "@/components/articles-archive-view";
import { ArticlesArchiveSearch } from "@/components/articles-archive-search";
import { ArticlePagination } from "@/components/article-pagination";
import { AppPromotion } from "@/components/app-promotion";
import { SiteHeaderNav } from "@/components/site-header-nav";
import { getArchiveHeading } from "@/lib/category-label";
import { createTranslator } from "@/i18n/create-translator";
import type { ArchiveMessages } from "@/i18n/get-archive-messages";
import { monoContainer } from "@/lib/cn";
import { articlesArchiveHref } from "@/sanity/lib/articles";
import { categoryLabels, archive, archiveHref } from "./fixtures";
import { feed, viewLabels, header } from "./site";

const t = createTranslator<ArchiveMessages>(archive.messages);
const samples = feed.map((article, i) => ({
  ...article,
  category: ["Weekly", "Routine", "Space", "Sleep", "Wellness", "Commute"][i],
}));
function Archive({
  initialQuery,
  banner,
}: {
  initialQuery: string;
  banner: boolean;
}) {
  const replay = new URLSearchParams(window.location.search).get("pinState");
  const saved = new URLSearchParams(replay ?? "");
  const [params, setParams] = useState(() =>
    replay
      ? new URLSearchParams(replay)
      : new URLSearchParams({ q: initialQuery }),
  );
  const q = params.get("q")?.trim() || "";
  const category = params.get("category") || undefined;
  const section = params.get("section") || undefined;
  const sort = params.get("sort") === "oldest" ? "oldest" : "newest";
  const conditions = { ...archive, category, section, q, sort } as const;
  const results = samples.filter(
    (article) =>
      (!category || article.category === category) &&
      (!section || article.category === "Space") &&
      [article.title, article.description].join(" ").includes(q),
  );
  if (sort === "oldest") results.reverse();
  const total = results.length;
  const page = Number(params.get("page")) || 1;
  const start = (page - 1) * 4;
  const end = Math.min(start + 4, total);
  const heading = getArchiveHeading(categoryLabels, t, category, section);

  return (
    <div
      data-pokit-pin-state={params.toString()}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.target as HTMLFormElement);
        const next = new URLSearchParams();
        data.forEach((value, key) => next.set(key, String(value)));
        setParams(next);
      }}
      onClickCapture={(event) => {
        if (
          event.metaKey ||
          event.ctrlKey ||
          event.altKey ||
          event.shiftKey ||
          !(event.target instanceof Element)
        )
          return;
        const link = event.target.closest("a");
        if (link?.pathname !== archiveHref) return;
        // Use real link destinations to keep pagination, filter and reset behavior aligned.
        event.preventDefault();
        event.stopPropagation();
        setParams(new URLSearchParams(link.search));
      }}
    >
      <SiteHeaderNav {...header} />
      <main className={monoContainer + " pt-10 pb-16 max-nav:pt-8"}>
        <header className="mb-10 max-nav:mb-8">
          <p className="label-caps text-muted">Archive</p>
          <h1 className="mt-3 text-[clamp(2.35rem,5.5vw,4rem)] font-medium leading-[1.08] tracking-[-0.035em]">
            {heading}
          </h1>
          <p
            role="status"
            className="mt-4 text-[.95rem] text-muted [overflow-wrap:anywhere]"
          >
            {q
              ? total
                ? t(
                    '"{{term}}" 검색 결과 {{total}}편 · {{start}}-{{end}}번째',
                    { term: q, total, start: start + 1, end },
                  )
                : t('"{{term}}"에 맞는 이야기가 없습니다.', { term: q })
              : t("총 {{total}}편 · {{start}}-{{end}}번째 ({{sortLabel}})", {
                  total,
                  start: start + 1,
                  end,
                  sortLabel: sort === "oldest" ? "오래된순" : "최신순",
                })}
          </p>
          <ArticlesArchiveSections
            {...conditions}
            categoriesAria="카테고리"
            categoryLabels={categoryLabels}
          />
          <ArticlesArchiveSearch {...conditions} key={params.toString()} />
        </header>
        {banner && (
          <div className="mb-10">
            <AppPromotion locale="ko" placement="archive" />
          </div>
        )}
        {total ? (
          <>
            <ArticlesArchiveView
              locale="ko"
              articles={results.slice(start, end)}
              categoryLabels={categoryLabels}
              labels={viewLabels}
              sort={sort}
              storageKey={replay ? null : "pokit-storybook-archive"}
              defaultView={saved.get("view") === "list" ? "list" : "grid"}
              newestHref={articlesArchiveHref(
                "ko",
                1,
                category,
                q,
                section,
                "newest",
              )}
              oldestHref={articlesArchiveHref(
                "ko",
                1,
                category,
                q,
                section,
                "oldest",
              )}
            />
            <ArticlePagination
              {...conditions}
              page={page}
              totalPages={Math.ceil(total / 4)}
            />
          </>
        ) : (
          <p className="rounded-[1.1rem] border border-ink/10 bg-white/60 px-5 py-8 text-muted">
            {t("다른 검색어를 시도하거나 검색을 초기화해 보세요.")}
          </p>
        )}
      </main>
    </div>
  );
}
const meta = {
  title: "화면 패턴/모든 이야기",
  id: "pokit-archive",
  component: Archive,
  args: { initialQuery: "", banner: true },
  argTypes: {
    initialQuery: { description: "처음 표시할 검색어" },
    banner: { description: "목록 상단의 프로모션 배너 표시" },
  },
  render: (args) => <Archive {...args} key={args.initialQuery} />,
  parameters: {
    layout: "fullscreen",
    nextjs: { navigation: { pathname: archiveHref } },
    docs: {
      description: {
        component:
          "서비스의 분류 탭·검색창·보기 전환·페이지 이동을 조합했습니다. ‘사진’을 검색하거나 ‘공간’을 선택하고 초기화해 보세요. 여섯 개의 고정 예시를 제목과 설명으로 검색하며, 페이지 이동을 확인하기 위해 한 번에 네 건씩 표시합니다. 보기 설정은 서비스와 분리됩니다.",
      },
    },
  },
} satisfies Meta<typeof Archive>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Browse: Story = { name: "탐색 · 검색 · 정렬" };
export const Filtered: Story = {
  name: "검색 결과",
  args: { initialQuery: "사진", banner: false },
};
export const Empty: Story = {
  name: "결과 없음과 초기화",
  args: { initialQuery: "메모장", banner: false },
};
