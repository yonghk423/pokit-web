# Web Brief for POKIT 1.1.0

POKIT 매거진 검색을 특정 화면 너비와 시작 조건에서 검토합니다. ChatGPT에서 시나리오를 요청하면 운영 화면과 Storybook 예시에서 검색창에 핀이 찍힌 링크 두 개를 받습니다. 검토자가 동일한 조건을 열어 재현할 수 있고, POKIT에서 의견을 작성하고 문서를 확인한 뒤 연결된 Slack 채널로 공유할 수 있습니다.

## 검토 시나리오

| 요청 | 링크에서 확인할 결과 |
| --- | --- |
| `Open the POKIT archive search filter review at 390 px in the live site and Storybook.` | 두 화면이 390px에서 열리고, 검색창에 핀과 ‘독서’가 표시됩니다. 검색하거나 초기화해도 Routine 분류와 오래된순이 유지됩니다. |
| `Open a keyboard focus review of the empty POKIT search field at 320 px.` | 두 화면에서 빈 검색창에 핀이 표시됩니다. Tab으로 이동하면 포커스 표시가 보이고, 초기화 링크는 표시되지 않습니다. |
| `Give me a 768 px review of POKIT archive search for ampersands and plus signs.` | 두 검색창에 `POKIT & 검색 + 2026`이 표시됩니다. Enter로 검색해도 `&`와 `+`가 검색어 한 개 안에 유지됩니다. |

운영 화면에는 발행된 글이 표시되고 Storybook에는 예시 데이터가 표시됩니다. 검색 결과 수는 각 화면의 데이터에 따라 달라집니다. 검토 화면의 **건의 내용**, **문서로 정리**, **Slack으로 보내기**는 각각 *Feedback*, *Preview document*, *Send to Slack*에 해당합니다. 운영 Slack 테스트는 검토 전용 채널을 연결한 환경에서 진행합니다.

## 배포 및 제출

1. `npm run test:web-brief-mcp`와 `npm run test:workspace`를 실행합니다. `npm run build:catalog`와 Next.js 빌드로 검색창 핀이 포함된 Storybook과 웹을 함께 배포합니다.
2. `POKIT_MCP_ORIGIN=https://www.pokitstory.com npm run test:web-brief-mcp`로 배포된 MCP 버전을 확인합니다. 브라우저에서 `POKIT_MCP_ORIGIN=https://www.pokitstory.com node scripts/test-web-brief-review.mjs`를 실행해 실제 링크와 재현 상태를 확인합니다.
3. `npm run package:web-brief-mcp`로 `.pokit-releases/web-brief-design-system-1.1.0.zip`을 묶습니다. OpenAI 대시보드에서 기존 **Web Brief for POKIT**의 새 버전으로 올리고 **Scan Tools**에서 세 가지 도구를 확인합니다.
4. ChatGPT에서 표의 세 요청을 실행해 반환된 링크를 직접 엽니다. 검토 결과와 화면을 녹화하는 경우 계정 정보가 없는 예시 세션을 사용합니다. 패키지의 긍정 5건과 부정 3건을 확인하고 심사를 요청합니다.

[OpenAI 플러그인 가이드라인](https://developers.openai.com/plugins/plugin-guidelines) · [플러그인 제출 안내](https://developers.openai.com/plugins/deploy/submission)
