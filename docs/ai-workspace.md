# POKIT AI Infra

공개 기획서, UI 피드백, 디자인 시스템과 마켓플레이스 페이지는 운영을 종료했다. 아래 생성과 알림 관련 내용은 기존 연동을 위한 기록이다.

## 관리자 화면

처음 사용하는 브라우저에서는 통합 대시보드 전용 링크를 열고 ‘관리’를 누른다. 연결한 브라우저에서는 `/ko/ai-infra/admin`을 바로 열 수 있다. 최근 활동 최대 500건 안에서 AI 성공 건, 예시와 템플릿 생성 건, 피드백 개수와 평균 평점을 표시한다. 웹에 접속한 고유 인원이나 절약한 시간은 측정하지 않는다.

전용 링크로 통합 대시보드와 관리자 화면의 조회, 변경, 디자인 리뷰 전송 승인 권한을 얻을 수 있다. 링크는 공유하지 않는다. 브라우저 연결은 180일 동안 유지된다. 어느 화면에서든 ‘기기 연결 해제’를 누르면 해당 브라우저의 두 화면에서 쓰는 쿠키가 삭제된다. 링크가 노출되면 서버의 `ANALYTICS_LINK_HASH`를 교체해 기존 링크와 모든 연결을 무효화한다.

## 작성 방식

- 초기 화면은 검토용 예시다. 연결 전에는 세 가지 예시와 규칙 기반 초안을 제공한다. 임의 입력의 앞 240자까지 목표에 사용하고 검색·요약·저장 관련 단어로 재사용 후보를 고른다. 편집 페이지나 실제 기능을 생성하지 않는다.
- Codex 사용자는 ‘Codex에서 작성한 기획서 가져오기’에서 요청문을 복사해 자신의 Codex 세션에 붙여 넣는다. 답변 JSON을 같은 대화상자에 붙이면 브라우저에서 검증하고 표시한다. 웹에서 사용자 Codex 계정을 공유하거나 호출하지 않는다.
- 운영 환경의 웹 서버는 OpenAI Responses API를 직접 호출한다. 실패하면 오류를 보여주고 사용자가 직접 템플릿을 선택할 수 있다.
- ‘디자인 시스템’의 8개 컴포넌트는 `src/design-system/catalog.ts`에서 관리하는 POKIT 웹 재사용 후보다. CSS 색상은 기존 테마를 참조한다. 화면은 SectionHeading을 사용한 순차 예시이며 실제 서버에 쓰지 않는다.

## 서버 설정

모든 설정은 서버에서만 사용한다. 로컬은 `.env.development.local`, 운영은 호스팅 서비스의 비밀 환경 변수에 둔다. 키나 실제 URL을 저장소, 공개 ZIP, 채팅에 넣지 않는다. 인증 토큰은 각각 `openssl rand -hex 32` 등으로 서로 다르게 만든다.

| 환경 변수 | 용도 |
| --- | --- |
| ANALYTICS_LINK_HASH | 통합 대시보드와 관리자 화면 전용 링크 검증에 사용하는 서버 비밀 값 |
| WORKSPACE_ADMIN_TOKEN | 스크립트의 관리자 API 호출용 토큰. 24자 이상 |
| WORKSPACE_SUPABASE_URL | 이 기능에 사용할 별도 Supabase 프로젝트의 기본 URL |
| WORKSPACE_SUPABASE_SERVICE_KEY | 같은 프로젝트의 서버용 secret 또는 service_role JWT |
| WORKSPACE_OPENAI_KEY | 웹 전용 Responses API 키 |
| WORKSPACE_SLACK_WEBHOOK | 웹 의견 알림 전용 Slack Incoming Webhook |
| WORKSPACE_RETRY_TOKEN | n8n 예약 전송 전용 인증 토큰. 관리자 API 토큰과 별개 |
| WORKSPACE_N8N_TOKEN | 대체 구성에서 사용하는 두 Webhook의 Header Auth 공통 값 |
| WORKSPACE_GENERATE_URL | 실제 생성 워크플로의 HTTPS Production URL |
| WORKSPACE_FEEDBACK_URL | Slack 통지 워크플로의 HTTPS Production URL |
| WORKSPACE_DAILY_LIMIT | 전체 AI 요청 수. UTC 기준 하루 기본 20회. 0이면 차단 |

### 저장소

운영용 DB에 [전용 SQL](../supabase/migrations/202612130001_workspace.sql)을 검토하고 적용한 뒤 Supabase 변수 두 개를 모두 설정한다. 모바일 앱 프로젝트로 자동 연결하지 않는다. 공개 역할에는 권한을 부여하지 않는다. 운영 모드에서 DB 설정이 없으면 AI 호출과 웹 의견 저장을 끄고 의견 전송은 이메일 작성 링크로 대체한다.

서버는 요청문과 기획서 본문을 이벤트에 기록하지 않는다. 생성 방식, 시간, 처리 시간, 평점과 제출한 직군·의견을 저장한다. 자동 삭제는 설정되지 않았다. 공개 전 보관 기간과 삭제 절차, 이용 안내를 운영 정책에 맞게 정한다. AI 호출 전에 한도를 원자적으로 예약하므로 실패한 요청도 차감된다. 인스턴스별 1분 20회 제한은 추가 보호용이다. 공개 전 배포 환경에서도 요청 제한과 모델 비용 상한을 설정한다.

### 운영 알림과 n8n 예약 전송

생성 요청은 서버가 `gpt-4.1-mini`로 직접 전송한다. 결과는 JSON Schema와 컴포넌트 허용 목록으로 확인한다. 서버가 요청문을 통계에 남기지 않으며 모델 호출 시 `store: false`를 지정한다.

공유 안내가 표시된 건의 폼에서 제출하면 서버가 Slack 비공개 채널로 대상, 직군, 건의 본문과 관리자 링크를 보낸다. 기존 기록과 기획서 검토 의견은 본문을 보내지 않는다. 웹 DB에 202612130003_suggestion_slack.sql과 202612130004_suggestion_document.sql을 순서대로 적용한다. 새 폼의 건의는 OpenAI로 정리한 후 원문과 함께 저장한다. 일일 한도와 API 오류 시 원문만 대기열에 넣는다. [최초 게시 및 재시도 워크플로](../automation/n8n/workspace-retry.json)는 5분 간격으로 `/api/ai/notify`에 POST한다. Header Auth 이름은 `Authorization`, 값은 `Bearer <WORKSPACE_RETRY_TOKEN>`이다. n8n은 재전송 여부만 받으며 DB 키, Slack 주소, 의견 본문을 받지 않는다. 서버가 DB에서 한 건씩 예약하고 Slack 성공 응답 후 처리 완료로 표시한다. 총 5번까지 시도한다. 전송 성공 직후 DB 기록만 실패하면 같은 알림이 반복될 수 있다. Mac이 꺼져 있으면 최초 전송과 재시도가 모두 지연된다.

### 대체 구성 · 공개 HTTPS n8n 서버 사용 시

직접 연결한 OpenAI 키와 Slack 주소가 있으면 이 두 워크플로보다 우선한다. 로컬 Docker의 n8n 관리 포트를 인터넷에 노출하지 않는다.

[기획서 생성](../automation/n8n/workspace-generate.json)과 [의견 알림](../automation/n8n/workspace-feedback.json)을 각각 새 워크플로로 가져온다. 필요한 쪽만 켤 수 있다. 두 파일 모두 비활성 상태이고 인증 정보가 없다.

1. 각 Workspace 노드에 Header Auth 자격 증명을 연결한다. 이름은 `X-Workspace-Token`, 값은 서버의 `WORKSPACE_N8N_TOKEN`과 동일하다.
2. 생성 워크플로의 Create brief에는 별도 Header Auth를 사용한다. 이름은 `Authorization`, 값은 `Bearer <OpenAI API 키>`다. 기본 요청은 Responses API에 `gpt-4.1-mini`로 보낸다. API 프로젝트에서 사용 가능한 모델과 한도를 확인한다. 웹 요청문이 n8n과 모델 제공자에게 전달된다. 별도 API 비용이 발생할 수 있다. 다른 모델 제공자로 교체할 때도 마지막 노드는 `{"plan": ...}` 객체를 반환해야 한다. 예시는 [JSON 문서](../plugins/web-brief/skills/web-brief/references/example.json)를 참조한다.
3. 의견 알림의 Notify Slack 노드에서 기존 Slack 자격 증명과 수신 채널을 직접 선택해 `CHOOSE_CHANNEL_ID`를 교체한다. OAuth를 사용하면 인증 방식도 맞춘다. 댓글 내용과 문서를 보내지 않는다. 알림이 실패해도 이미 저장한 의견은 관리자 화면에서 확인할 수 있다.
4. 준비된 워크플로만 활성화하고 각 Production URL을 서버에 넣는다. 실제 서비스 알림 전에 별도 테스트 채널에서 검증한다. 외부 배포 서버에서 개인 컴퓨터의 localhost로 연결할 수 없다.

## 개발자 배포와 검사

[설치 방법](web-brief-install.md)을 참고한다. 저장소의 `.agents/plugins/marketplace.json`은 GitHub로 배포하는 POKIT 마켓플레이스다. OpenAI 공식 디렉터리 심사는 별도 절차이다. 공개 ZIP에는 마켓플레이스와 설치 안내가 있고, `.pokit-releases/web-brief-review-<버전>.zip`은 심사용 단일 플러그인이다. GitHub 릴리스 태그는 `web-brief-v<버전>`으로 지정하고 검증한 `public/downloads/web-brief.zip`을 첨부한다. 관리 화면의 다운로드 조회는 해당 버전의 GitHub 릴리스 파일 횟수만 표시한다. 설치 수, 외부인 수나 조직 도입 실적을 의미하지 않는다. 스킬을 수정하면 버전과 안내를 맞추고 다음 명령으로 허용된 파일만 다시 묶는다.

```sh
sh scripts/package-web-brief.sh
unzip -l public/downloads/web-brief.zip
npm run test:workspace
npm run check
npm run build
```

테스트에서는 가짜 n8n 및 Supabase 응답으로 요청 제한, 응답 검증, 알림에서 자유 입력 제외, 관리자 권한을 점검한다. 실서비스 연동 검증은 별도로 필요하다.

## 배포 확인

`PLAYWRIGHT_CHANNEL=chrome npm run test:distribution -- https://www.pokitstory.com`으로 공개 경로 종료, 푸터, 배포 ZIP과 관리자 화면을 확인한다. 테스트는 관리자 API 응답을 모의 처리한다.
