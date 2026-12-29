# Web Brief for POKIT 1.1.0

운영 MCP는 실제 화면의 핀과 컴포넌트 가이드만 제공합니다. 아래 Storybook 비교 절차는 별도 로컬 개발 환경에서만 사용할 수 있습니다.

## 디자인 시스템 변경 검토

1. [디자인 시스템](https://www.pokitstory.com/ko/ai-infra/design-system?token=button-surface&hex=181A2E)에서 버튼 배경을 선택합니다. 공통 버튼을 거쳐 검색창까지 이어지는 참조 경로를 펼치면 Storybook과 구현 코드를 확인할 수 있습니다.
2. 버튼과 글자가 같은 색이면 명암비가 1:1로 표시됩니다. 민트색을 선택한 뒤 운영 화면과 Storybook 비교를 엽니다. 변경안은 Storybook 예시에만 적용됩니다.
3. 브라우저는 실제 계산된 색상과 너비, 검색어, 분류·정렬, 초기화 링크, 레이블 연결과 가로 넘침을 검사합니다. 한쪽 검색어를 바꿔 불일치가 표시되는지 확인합니다. 리포트에는 직접 입력한 검색어 대신 변경 여부를 담습니다.
4. Storybook의 핀 피드백을 열면 제안 색상과 시작 조건이 복원됩니다. 직접 입력한 의견을 문서로 정리하고 확인하면 Slack에 공유할 수 있습니다.

`trace_pokit_color_impact`는 문서화된 TSX 모듈에서 정적 색상 클래스와 CSS 변수, 공통 버튼 유틸리티 및 모듈 간 import를 추적합니다. 조건부 경로를 포함하고 동적 클래스와 별도 스타일시트는 분석 범위 밖입니다. `npm run design:tokens`가 색상과 의존 관계를 내보내고 CI가 `npm run design:check`로 일치 여부를 검사합니다.

## 검토 시나리오

| 요청 | 링크에서 확인할 결과 |
| --- | --- |
| `Open the POKIT archive search filter review at 390 px in the live site and Storybook.` | 두 화면이 390px에서 열리고, 검색창에 핀과 ‘독서’가 표시됩니다. 검색하거나 초기화해도 Routine 분류와 오래된순이 유지됩니다. |
| `Open a keyboard focus review of the empty POKIT search field at 320 px.` | 두 화면에서 빈 검색창에 핀이 표시됩니다. Tab으로 이동하면 포커스 표시가 보이고, 초기화 링크는 표시되지 않습니다. |
| `Give me a 768 px review of POKIT archive search for ampersands and plus signs.` | 두 검색창에 `POKIT & 검색 + 2026`이 표시됩니다. Enter로 검색해도 `&`와 `+`가 검색어 한 개 안에 유지됩니다. |

운영 화면에는 발행된 글이 표시되고 Storybook에는 예시 데이터가 표시됩니다. 검색 결과 수는 각 화면의 데이터에 따라 달라집니다. 검토 화면의 **건의 내용**, **문서로 정리**, **Slack으로 보내기**는 각각 *Feedback*, *Preview document*, *Send to Slack*에 해당합니다. 운영 Slack 테스트는 검토 전용 채널을 연결한 환경에서 진행합니다.

## 배포 및 제출

1. `npm run test:web-brief-mcp`와 `npm run test:workspace`를 실행합니다. 운영에는 Next.js 웹만 배포합니다. Storybook 비교는 로컬 전용입니다.
2. `POKIT_MCP_ORIGIN=https://www.pokitstory.com npm run test:web-brief-mcp`로 배포된 MCP 버전을 확인합니다. 브라우저에서 `POKIT_MCP_ORIGIN=https://www.pokitstory.com node scripts/test-web-brief-review.mjs`를 실행해 실제 링크와 재현 상태를 확인합니다.
3. `npm run package:web-brief-mcp`로 `.pokit-releases/web-brief-design-system-1.1.0.zip`을 묶습니다. OpenAI 대시보드에서 기존 **Web Brief for POKIT**의 새 버전으로 올리고 **Scan Tools**에서 네 가지 도구를 확인합니다.
4. ChatGPT에서 표의 세 요청을 실행해 반환된 링크를 직접 엽니다. 검토 결과와 화면을 녹화하는 경우 계정 정보가 없는 예시 세션을 사용합니다. 패키지의 긍정 5건과 부정 3건을 확인하고 심사를 요청합니다.

[OpenAI 플러그인 가이드라인](https://developers.openai.com/plugins/plugin-guidelines) · [플러그인 제출 안내](https://developers.openai.com/plugins/deploy/submission)
