# POKIT 디자인 리뷰

[개발 협업 화면](https://www.pokitstory.com/ko/ai-infra/design-system#adoption)에서 요청 예시를 선택하거나 직접 입력한다. 검색어는 브라우저에만 남는다. Codex가 저장소의 AGENTS.md를 읽으면 UI 요청마다 같은 검색 규칙으로 후보를 찾고 실제 파일에서 제약을 확인한다. 모델 호출이나 개인용 API 키가 필요하지 않다.

## 로컬 작업

```sh
npm run design:plan -- --snapshot "글 카드에 북마크 저장 버튼을 추가"
npm run design:plan -- "전체 보기 링크"
npm run design:tokens
npm run design:check
npm run design:review -- --baseline .pokit-ai/design-<작업을-시작할-때-출력한-ID>.json
npm run test:design
```

- `--snapshot`은 작업 시작 당시의 파일 해시, 사용 위치, 토큰과 검출 결과를 Git에서 제외되는 .pokit-ai에 저장한다. 요청이나 소스 전체를 저장하지 않는다. 이전 작업의 변경이 섞인 폴더에서 특히 유용하다. 위 예시에서는 명령이 출력한 실제 경로를 사용한다.
- `npm run design:review -- --base HEAD`는 현재 작업 트리를 최신 커밋과 비교한다. 커밋된 변경을 포함하려면 비교할 기준 커밋을 지정한다. 두 명령 모두 `--json`을 지원한다.
- 후보는 references.ts의 용도, 상태와 검사 항목, reuse.ts의 한국어·영어 표현을 사용한다. CLI는 import한 별칭과 사용 위치를 찾고, 미등록 export도 이름으로 검색한다. 기능에 맞는지는 Codex가 호출부와 props를 읽어 판단한다. 예를 들어 글 검색 폼은 책 검색에 그대로 적용할 수 없다.
- 테마, 등록된 모듈의 토큰 의존성, 사용 집계가 바뀌면 `npm run design:tokens`로 생성 파일을 갱신한다. 수기로 집계를 바꾸지 않는다. 새 공통 컴포넌트에는 references.ts, Storybook 문서와 사용 의도를 추가한다. 기존 외부 MCP의 도구 계약은 별도로 관리한다.

## 자동 검사

PR의 병합 예정 트리와 첫 번째 부모를 비교한다. 분석기는 src/app과 src/components 안의 TSX, JSX, CSS를 읽고 테스트와 스토리를 제외한다. 파일별로 규칙과 값이 같은 검출 건수를 비교해 줄 이동을 무시한다. 같은 파일에서 같은 값의 사용처를 옮기면 차이가 없고 파일 이름을 바꾸면 새 파일로 센다.

- 새 색상 리터럴, 빈 컨트롤, 중첩된 상호작용, 버튼과 링크의 역할 오류, 주요 토큰 조합의 명암비 미달 또는 계산 불가가 생기면 검사가 실패한다. 테마 정의는 허용한다. 5개 조합은 글자와 버튼 기본·호버 배경, 입력, 레이블, 본문이다. 지정한 일반 텍스트 기준은 4.5 대 1이다.
- 별도로 만든 알약 모양 버튼·링크와 q 검색 입력은 검토 대상으로 표시한다. 용도가 다를 수 있으므로 자동 교체하지 않는다. 링크 미리보기는 운영 환경에 색상 하나를 적용한다. 전체 변경의 정적 명암비와 PR 빌드의 Storybook 브라우저 검사는 별도로 확인한다.
- 정적 검사는 모든 실행 경로, 동적으로 조합한 색상, 배럴 재수출, CSS 상속이나 시각적 동일성을 판단하지 못한다. 키보드, 긴 번역과 모바일 상태는 Storybook에서 함께 검토한다.
- 같은 저장소 PR에는 봇 댓글 한 개가 갱신된다. 포크 PR에는 Actions 요약과 보고서만 제공한다. 쓰기 권한은 소스 체크아웃과 패키지 설치를 하지 않는 별도 작업에만 둔다. JSON 및 Markdown은 14일간 보관한다. PR 생성, 승인, 병합은 이 자동화에서 수행하지 않는다.

## 지표 해석

사용 위치 수는 공통 모듈을 직접 import하여 JSX에 배치한 곳의 수다. 반복 렌더링이나 실제 사용자의 클릭 수를 세지 않는다. 표시하는 사용률은 PillButton, PillLink, ArticlesArchiveSearch의 사용 위치를 이 세 구현과 중복 후보를 합한 위치 수로 나눈 값이다. 관리 및 디자인 도구 화면도 포함한다. 색상 직접 입력은 정적으로 검출한 리터럴 횟수다.

공개 GitHub의 최근 갱신 PR 30개와 댓글 100개에서 최신 커밋과 봇 댓글이 일치하는 항목을 찾는다. 공개 화면에는 최대 3건, 관리자에게는 최대 5건을 보여준다. 첫 자동 리뷰와 병합까지의 시간은 PR 생성 시점부터 계산한다. 수동 리뷰는 각 PR의 처음 100개 GitHub 리뷰 중 사람이 제출한 건수다. 댓글이나 모든 수동 작업을 집계하지 않으며 절감 시간으로 환산하지 않는다. 조회 제한이나 장애가 발생해도 로컬 집계와 검색은 동작한다.

## Slack 승인과 운영 확인

1. [관리 화면](https://www.pokitstory.com/ko/ai-infra/admin#design-review)에서 기존 관리자 키로 로그인하고 ‘최신 리뷰 조회’를 누른다. 공개 GitHub에서 현재 커밋에 해당하는 봇 검토 결과를 다시 읽는다.
2. 보낼 PR, 커밋과 건수를 확인하고 해당 항목에서 ‘Slack 전송 승인’을 누른다. 서버가 관리자 인증, 승인 여부와 최신 커밋을 재확인한다. 전달 내용은 서버에서 정한 형식의 숫자와 GitHub 링크로 제한한다. 사용자 요청, 코드와 자유 입력은 보내지 않는다.
3. PR 번호·커밋별 고정 ID로 기존 Supabase 대기열에 한 번만 등록한다. [기존 n8n 워크플로](../automation/n8n/workspace-retry.json)가 5분마다 한 건을 선점한다. 서버가 기존 Slack Webhook의 성공 응답을 받은 후 처리한다. 전송 직후 DB 갱신만 실패하면 재시도 시 중복 수신될 수 있다. GitHub에 Slack 키를 넣지 않는다.
4. 관리자 화면에 다시 로그인해 최근 기록의 대기·완료 상태를 확인한다. n8n이 중지되었거나 Slack이 실패한 경우 [기존 운영 안내](ai-workspace.md)를 따른다. PR 알림은 사용자 의견 통계에서 제외한다.

```sh
npm run check
npm run test:workspace
npm run test:web-brief-mcp
npm run test:storybook
npm run build
npm start
# 별도 터미널에서 빌드한 화면 검사
node scripts/design/browser.mjs
```

브라우저 검사는 `POKIT_MCP_ORIGIN`으로 검사할 서버를 지정할 수 있다. 네 가지 화면 폭, 사용 예시, 복사, 공개 Storybook 링크 제거 여부와 접근성을 검사하며 실제 Slack 메시지를 보내지 않는다.
