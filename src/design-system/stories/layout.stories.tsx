import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useSyncExternalStore } from "react";
import { monoContainer, narrowContainer } from "@/lib/cn";
import tokens from "../../../public/downloads/pokit-web.tokens.json";
import s from "../handbook.module.css";

function subscribe(listener: () => void) {
  window.addEventListener("resize", listener);
  return () => window.removeEventListener("resize", listener);
}
function Grid() {
  const width = useSyncExternalStore(
    subscribe,
    () => window.innerWidth,
    () => 0,
  );
  const { nav, archive } = tokens.breakpoint;
  return (
    <div className={s.book + " " + monoContainer + " " + s.sheet}>
      <span className={s.eyebrow}>Foundations　/　Layout</span>
      <h1>반응형 그리드</h1>
      <p>
        뷰포트 도구에서 화면 너비를 바꾸세요. 글 목록 갤러리의 열 수와 간격을
        같은 기준으로 보여 줍니다.
      </p>
      <section>
        <h2>
          현재 {width}px{" "}
          <small>
            {width < nav.$value.value
              ? width < archive.$value.value
                ? 1
                : 2
              : 4}
            열
          </small>
        </h2>
        <div className={s.cells}>
          {[1, 2, 3, 4].map((i) => (
            <span key={i}>0{i}</span>
          ))}
        </div>
        <dl className={s.spec}>
          <div>
            <dt>320–559px · 한 열</dt>
            <dd>
              글 목록 행에서 표지가 본문 아래에 놓입니다. 분류 탭은 여러 줄로
              정렬합니다.
            </dd>
          </div>
          <div>
            <dt>560–899px · 두 열</dt>
            <dd>
              목록 표지가 제목 옆에 배치됩니다. 홈 피드는 대표 글 아래에
              유지합니다.
            </dd>
          </div>
          <div>
            <dt>900px 이상 · 네 열</dt>
            <dd>
              홈 피드는 우측 열로 이동합니다. 글 목록은 열 간격 16px, 줄 간격
              32px입니다.
            </dd>
          </div>
        </dl>
      </section>
      <section>
        <h2>콘텐츠 너비</h2>
        <p>
          홈과 글 목록의 바깥 여백은 16–24px 사이에서 화면 너비의 1.8%로
          변합니다. 긴 본문은 여백을 포함해 42rem까지 넓어집니다.
        </p>
        <div
          className={
            narrowContainer + " my-5 border-x-2 border-green bg-white py-6"
          }
        >
          <strong>읽기 영역 · 42rem</strong>
          <p>
            긴 글과 지원 문서는 가운데 정렬한 좁은 영역에서 읽습니다. 화면이
            넓어져도 한 줄이 지나치게 길어지지 않도록 합니다.
          </p>
        </div>
      </section>
    </div>
  );
}
const meta = {
  title: "기본 스타일/레이아웃",
  id: "pokit-layout",
  parameters: {
    layout: "fullscreen",
    controls: { disable: true },
    docs: {
      description: {
        component:
          "서비스의 글 갤러리를 기준으로 합니다. 캐러셀과 프로모션 배너는 별도의 전환 기준을 사용합니다.",
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;
export const GridSpec: Story = { name: "너비별 열 수", render: () => <Grid /> };
export const Spacing: Story = {
  name: "간격과 모서리",
  render: () => (
    <div className={s.book + " " + monoContainer + " " + s.sheet}>
      <span className={s.eyebrow}>Foundations　/　Spacing</span>
      <h1>간격과 모서리</h1>
      <p>POKIT 웹에서 반복되는 간격입니다. 막대는 실제 길이로 표시됩니다.</p>
      {(
        [
          [4, "보기 전환 내부 간격"],
          [6, "태그 사이"],
          [8, "검색창과 버튼 사이"],
          [12, "제목 위 여백"],
          [16, "갤러리 열 사이"],
          [20, "섹션 구분선 아래"],
          [24, "제목과 전체 보기 사이"],
          [32, "갤러리 줄 사이"],
          [40, "좁은 화면 섹션 사이"],
          [48, "넓은 화면 섹션 사이"],
        ] as const
      ).map(([size, label]) => (
        <div key={size} className={s.measure}>
          <div>
            <code>{size}px</code>
            <i style={{ width: size }} />
          </div>
          {label}
        </div>
      ))}
      <section>
        <h2>모서리 반경</h2>
        <div className={s.geometry}>
          {[
            ["배너", "12px"],
            ["목록 표지", "0.85rem"],
            ["글 카드", "1.1rem"],
            ["대표 글", "1.25rem"],
            ["버튼", "9999px"],
          ].map(([label, radius]) => (
            <span key={label} style={{ borderRadius: radius }}>
              {label}
              <code>{radius}</code>
            </span>
          ))}
        </div>
      </section>
    </div>
  ),
};
