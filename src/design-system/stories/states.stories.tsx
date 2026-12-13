import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { PillButton, PillLink } from "@/components/pill-button";
import { CAROUSEL_AUTOPLAY_MS } from "@/lib/use-carousel-autoplay";
import s from "../handbook.module.css";
function States() {
  const [count, setCount] = useState(0);
  return (
    <div className={s.book + " " + s.sheet}>
      <span className={s.eyebrow}>Foundations　/　Interaction</span>
      <h1>상태와 동작</h1>
      <p>
        버튼에 마우스를 올리거나 Tab으로 이동해 보세요. 같은 모양이어도 링크는
        이동하고 버튼은 작업을 실행합니다.
      </p>
      <section>
        <h2>공통 버튼</h2>
        <div className="my-6 flex flex-wrap items-center gap-5">
          <PillButton onClick={() => setCount((n) => n + 1)}>
            실행하기
          </PillButton>
          <PillButton disabled>입력 대기</PillButton>
          <PillButton disabled aria-busy>
            저장 중…
          </PillButton>
          <PillLink href="/ko/articles">모두 보기</PillLink>
        </div>
        <p role="status">버튼 실행 횟수　{count}회</p>
        <dl className={s.spec}>
          <div>
            <dt>기본 · 마우스 호버</dt>
            <dd>
              기본 면은 #E3E2DF, 호버는 #D7D6D2입니다. 150ms 동안 배경색과
              그림자가 함께 변합니다.
            </dd>
          </div>
          <div>
            <dt>키보드 포커스</dt>
            <dd>
              외곽선은 2px, 간격은 2px입니다. 밝은 배경에서는 ink를 사용합니다.
              링크는 Enter, 버튼은 Enter 또는 Space로 실행합니다.
            </dd>
          </div>
          <div>
            <dt>비활성 · 처리 중</dt>
            <dd>
              중복 실행을 막을 때 disabled를 사용합니다. 처리 중에는 레이블도
              현재 작업으로 바꿉니다.
            </dd>
          </div>
        </dl>
      </section>
      <section>
        <h2>화면 전환과 모션</h2>
        <dl className={s.spec}>
          <div>
            <dt>글 카드 · 500ms</dt>
            <dd>
              포인터를 올리면 표지가 1.03배로 커집니다. 사진의 중심과 모서리
              잘림을 확인합니다.
            </dd>
          </div>
          <div>
            <dt>홈 첫 화면 · 950ms</dt>
            <dd>
              대표 영역이 올라오며 나타납니다. 운영체제의 동작 줄이기를 켜면 이
              애니메이션을 생략합니다.
            </dd>
          </div>
          <div>
            <dt>캐러셀 · {CAROUSEL_AUTOPLAY_MS / 1000}초</dt>
            <dd>
              자동 재생을 켠 경우에만 적용됩니다. 포인터가 영역 안에 있거나
              포커스가 들어오면 멈춥니다.
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
const meta = {
  title: "기본 스타일/상태와 동작",
  id: "pokit-states",
  component: States,
  parameters: { controls: { disable: true } },
} satisfies Meta<typeof States>;
export default meta;
export const Interaction: StoryObj<typeof meta> = {
  name: "버튼과 모션",
  render: () => <States />,
};
