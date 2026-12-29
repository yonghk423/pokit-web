# POKIT 웹 디자인 시스템

## 로컬에서 확인

`npm run storybook`으로 화면 크기와 키보드 조작을 확인합니다. 공개 디자인 시스템과 AI Infra 피드백 페이지는 운영을 종료했습니다.

## 코드 기준

- [공통 테마](../src/app/globals.css)에서 색상, 글꼴과 화면 너비 기준을 관리합니다.
- [공통 버튼](../src/components/pill-button.tsx)은 동작용 `PillButton`과 이동용 `PillLink`를 제공합니다.
- [컴포넌트 문서](../src/design-system/references.ts)에서 검색 목록, 사용 기준, 동작, 검토 항목과 소스 경로를 관리합니다. 새 컴포넌트를 추가할 때 [스토리](../src/design-system/stories)의 ID를 문서에도 등록하세요. [기존 목록](../src/design-system/catalog.ts)은 빠른 예제와 AI 기획서에서 사용하는 이름을 유지합니다.
- `npm run storybook`으로 개발 중인 예시를 확인합니다. `npm run build:storybook`은 회귀 검사에 사용할 `storybook-static/`을 생성합니다.

## Storybook 검토

- **화면 패턴**에서 홈 대표 글과 피드, 아카이브를 확인합니다. 시작하기의 주간 브리핑은 전용 페이지 예시로 연결됩니다. 기사 제목과 요약은 예시용이고 표지는 공개 이미지 주소를 사용합니다. 목록의 보기 설정은 실제 서비스와 별도로 저장합니다.
- **화면 크기** 도구에는 320, 390, 559, 560, 768, 899, 900, 1440px이 있습니다. 글 갤러리가 560px에서 두 열, 900px에서 네 열로 전환되는지 확인하세요.
- **Accessibility**에서 자동 접근성 검사 결과를 확인합니다. 주요 스토리에서는 키보드 버튼 실행, 검색 초기화, 페이지 경계와 빈 상태도 검사합니다.

## Figma 변수

`npm run design:tokens`는 웹의 `@theme`에서 Figma용 [DTCG JSON](../public/downloads/pokit-web.tokens.json)을 생성합니다. `npm run design:check`는 CSS와 JSON이 일치하는지 검사합니다.

Figma의 Variables에서 POKIT Web 컬렉션을 선택하고 모드의 Import mode에서 JSON을 가져옵니다. 새 컬렉션에서는 토큰 파일을 Variables 창에 놓아 모드를 생성할 수 있습니다. 파일 편집 권한이 필요합니다. [Figma 변수 가져오기 안내](https://help.figma.com/hc/en-us/articles/15343816063383-Modes-for-variables)

토큰에는 색상, 대표 글꼴 이름과 화면 전환 기준이 포함됩니다. Figma 글꼴 변수는 단일 글꼴 이름을 저장합니다. 웹의 언어별 대체 글꼴 순서는 CSS에서 관리합니다.

### Storybook 회귀 검사

Node.js 24에서 `npm ci` 후 최초 한 번 `npx playwright install chromium`을 실행합니다.
`npm run test:storybook`은 정적 빌드를 만들고 127.0.0.1의 6028 포트에서 브라우저 검사를 실행합니다.
Chrome이 이미 설치된 Mac에서는 `PLAYWRIGHT_CHANNEL=chrome npm run test:storybook`으로 실행할 수 있습니다.
빌드에는 Google Fonts에 대한 네트워크 접근이 필요합니다.

- 예제마다 320, 390, 768, 1440px에서 렌더링과 play 함수, 페이지 가로 넘침, axe의 WCAG 2.0·2.1 A/AA 규칙을 검사합니다. 문서는 1440px에서 렌더링을 확인합니다.
- 검색은 네 언어에서 라벨 포커스, Enter 제출, 특수문자와 필터 전달, 초기화 링크를 확인합니다. 검색 요청은 테스트 브라우저에서 가로채므로 운영 데이터에 접근하지 않습니다.
- 시작 화면의 내부 링크, 검색과 검토 양식, 색상 복사, 명암비 경고, 갤러리와 레이아웃 예시의 열 수, 모바일 헤더 겹침도 검사합니다.
- PR과 develop·main 푸시에서 GitHub Actions가 실행됩니다. 실패 시 실행 기록의 storybook-failures에서 화면과 trace.zip을 7일 동안 받을 수 있습니다. 로컬에서는 `npx playwright show-trace <trace.zip 경로>`로 재현합니다.
- 자동 검사가 통과해도 문구의 적절성, 화면 낭독 순서, 실제 기기에서의 터치 조작은 별도로 검토합니다.

운영 사이트에서 `/storybook` 및 하위 주소는 HTTP 410을 반환합니다. 이전에 만든 `public/storybook`이 남아 있으면 운영 빌드 전에 public 밖으로 옮기세요.
