# Daylight 서재 운영자 채팅

포킷스토리 공개 페이지와 앱 지원 페이지에서는 Daylight 소개와 운영자 피드백만 표시한다. 서재에서는 책 찾기, 저장, 독서 기록도 안내한다.

웹과 앱 웹뷰의 `/{locale}/app/library`에서 캐릭터를 누르고 ‘운영자에게 피드백 보내기’를 선택한다. 서재의 책 상세 화면을 열면 캐릭터가 잠시 사라진다.

## 운영자가 답장하는 방법

[비공개 문의 채널](https://app.slack.com/client/T0C57QJT1R7/C0CRYHFNDD1)에서 문의별 첫 메시지에 **스레드로 텍스트 답장**을 단다. 이 스레드에 사람이 쓴 일반 텍스트 답장은 방문자에게 보인다. 내부 메모는 다른 곳에 남긴다. 채널의 새 글, 봇 메시지, 파일, 편집과 삭제 이벤트는 방문자에게 전달되지 않는다. 이미 전달한 답글은 Slack에서 지워도 웹 대화에 남는다.

방문자가 첫 전송에 동의하면 선택한 국적·성별·연령대, 언어와 접속 화면 종류가 문의 상단에 표시된다. ‘응답 안 함’ 항목은 생략한다. 방문자가 다시 보내면 같은 스레드에 댓글이 추가된다. ‘새 문의’를 선택하고 확인하면 브라우저의 문의 쿠키가 교체되고 다음 전송부터 별도 스레드가 열린다.

운영자 채팅을 열거나 탭으로 돌아올 때 한 번 조회한다. 메시지가 있고 채팅이 보이는 동안만 15초 후부터 확인하며 변화가 없으면 30초, 60초, 최대 120초까지 간격을 늘린다. 변경이 없으면 메시지 본문은 생략한다. 창을 닫으면 조회와 답글 알림을 중단한다. 브라우저와 앱은 저장 공간을 공유하지 않는다. 30일간 유효한 HttpOnly 쿠키가 있는 환경에서 최근 100개 메시지를 조회한다. 쿠키를 지우면 다시 연결할 수 없다. 사용자가 공용 기기에서 대화를 마친 뒤에는 ‘새 문의’를 사용해 연결을 끊을 수 있다.

## 설정

웹 전용 Supabase 프로젝트를 사용한다. 이 저장소의 기본 연결은 앱 DB를 가리킬 수 있으므로 명시적으로 웹 프로젝트를 지정한다.

1. 웹 프로젝트에 `supabase/migrations/202612130005_daylight_chat.sql`과 `supabase/migrations/202612140001_daylight_retention.sql`을 순서대로 적용한다. RLS가 설정된 테이블과 채팅 함수는 서버 역할만 호출한다.
2. 전용 Slack 앱에 `chat:write`, `groups:history` 봇 권한을 주고 비공개 문의 채널 한 곳에만 초대한다. 워크스페이스와 채널 ID, 봇 토큰, 서명 비밀키는 해당 Supabase 프로젝트의 Edge Functions Secrets에 각각 `DAYLIGHT_SLACK_TEAM`, `DAYLIGHT_SLACK_CHANNEL`, `DAYLIGHT_SLACK_BOT_TOKEN`, `DAYLIGHT_SLACK_SIGNING_SECRET`으로 저장한다.
3. `supabase functions deploy daylight-chat --remote=<웹 프로젝트 ref> --use-api --no-verify-jwt`로 함수를 배포한다. Slack 요청은 원문 서명 및 시간을, 웹 요청은 서버 전용 키를 검사한다. Slack Event Subscriptions의 Request URL을 웹 프로젝트의 `/functions/v1/daylight-chat/events`로 설정하고 Verified 상태에서 `message.groups`를 구독한다.
4. Next.js 서버는 기존 `WORKSPACE_SUPABASE_URL` 및 `WORKSPACE_SUPABASE_SERVICE_KEY`로 웹 프로젝트에 연결할 수 있다. 별도 설정을 쓰는 환경에서는 `DAYLIGHT_CHAT_URL`을 웹 프로젝트의 `/functions/v1/daylight-chat`까지 포함한 URL로, `DAYLIGHT_CHAT_KEY`를 서버와 Edge Functions에 같은 32바이트 난수의 16진수 문자열로 설정한다. 별도 키 설정이 우선한다. 키가 바뀌면 이전 키로 연결된 대화를 조회할 수 없다. 브라우저에 키를 공개하지 않는다.

메시지 본문과 문의 식별자, 전송 제한용 일별 네트워크 해시는 웹 DB에 저장한다. 메시지는 각각 생성 7일 후 조회에서 제외되며 매시 17분 pg_cron이 만료된 행을 삭제한다. 모든 메시지가 만료된 스레드의 이후 답변은 전달되지 않는다. Slack 보관 정책은 별도다. Google Analytics에 입력값을 보내지 않는다.

## 검증

`node --import tsx --test scripts/library-chat.test.mjs`는 실제 전송 없이 서명, 채널, 재시도, 스레드 연결, 접근 제한을 검증한다. 배포 직후에는 개인정보 없는 테스트 문의와 추가 메시지를 보내고, 해당 스레드에 남긴 답장이 같은 브라우저에서만 보이는지 확인한다. Slack 전송 직후 DB 연결이 끊어지면 재전송으로 중복 문의가 생길 수 있다.
