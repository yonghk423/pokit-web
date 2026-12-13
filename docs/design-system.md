# POKIT 웹 디자인 시스템

## 웹에서 확인

AI Infra의 ‘디자인 시스템’ 탭에서 ‘디자인 시스템 전체 보기’를 선택하면 색상, 글꼴, 화면 기준과 재사용 컴포넌트를 확인할 수 있습니다. 주소는 `/ko/ai-infra/design-system`입니다.

## 코드 기준

- [공통 테마](../src/app/globals.css)에서 색상, 글꼴과 화면 너비 기준을 관리합니다.
- [공통 버튼](../src/components/pill-button.tsx)은 동작용 `PillButton`과 이동용 `PillLink`를 제공합니다. 매거진과 AI Infra에서 같은 스타일을 사용합니다.
- [컴포넌트 목록](../src/design-system/catalog.ts)은 웹 가이드, Storybook, AI 기획서에서 참조합니다. 기존 기획서가 사용하는 컴포넌트 이름은 유지합니다.
- `npm run storybook`으로 컴포넌트의 동작과 스타일을 확인합니다. `npm run build:storybook`은 정적 결과를 `storybook-static/`에 생성합니다.

## Figma 변수

`npm run design:tokens`는 웹의 `@theme`에서 Figma용 [DTCG JSON](../public/downloads/pokit-web.tokens.json)을 생성합니다. `npm run design:check`는 CSS와 JSON이 일치하는지 검사합니다.

Figma의 Variables에서 POKIT Web 컬렉션을 선택하고 모드의 Import mode에서 JSON을 가져옵니다. 새 컬렉션에서는 토큰 파일을 Variables 창에 놓아 모드를 생성할 수 있습니다. 파일 편집 권한이 필요합니다. [Figma 변수 가져오기 안내](https://help.figma.com/hc/en-us/articles/15343816063383-Modes-for-variables)

토큰에는 색상, 대표 글꼴 이름과 화면 전환 기준이 포함됩니다. Figma 글꼴 변수는 단일 글꼴 이름을 저장합니다. 웹의 언어별 대체 글꼴 순서는 CSS에서 관리합니다.
