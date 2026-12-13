# Web Brief 0.2.0

웹 프로젝트의 컴포넌트와 화면 흐름을 검토해 기획서와 QA 체크리스트를 작성하는 Codex 스킬입니다. [POKIT AI Infra](https://www.pokitstory.com/ko/ai-infra)에서는 설치 없이 기획서를 만들고 공유할 수 있습니다.

## GitHub에서 설치

Git과 `codex plugin` 명령을 지원하는 Codex CLI가 필요합니다. GitHub의 [패키지 내용](https://github.com/yonghk423/pokit-web/tree/develop/plugins/web-brief)을 확인한 뒤 터미널에서 실행하세요. 이미 pokit-web 마켓플레이스를 등록했다면 `codex plugin marketplace list`로 출처를 확인하세요.

```sh
codex plugin marketplace add https://github.com/yonghk423/pokit-web.git --ref develop --sparse .agents/plugins --sparse plugins/web-brief
codex plugin add web-brief@pokit-web
codex plugin list --marketplace pokit-web
```

## 사용

대상 프로젝트에서 새 Codex 대화를 열고 다음과 같이 요청합니다.

> $web-brief 글을 나중에 읽을 수 있게 저장하는 기능을 기획해 줘. 기존 컴포넌트와 추가 작업, 저장 실패 시 복구 방법을 구분해 줘.

POKIT에서 검토하려면 웹의 ‘Codex에서 작성한 기획서 가져오기’에서 요청문을 복사해 스킬 이름 뒤에 붙여 넣습니다. 결과 JSON에서 비공개 정보를 확인하고 직접 가져오세요. 스킬에는 외부 서버 연결이나 자동 전송 기능이 없습니다. 프로젝트 내용에는 사용 중인 Codex 환경의 데이터 처리 설정이 적용됩니다.

## GitHub 설치본 업데이트

```sh
codex plugin marketplace upgrade pokit-web
codex plugin add web-brief@pokit-web
codex plugin list --marketplace pokit-web
```

## ZIP으로 설치

다운로드한 ZIP의 압축을 풀고 숨김 디렉터리 `.agents`와 `plugins`가 있는 폴더에서 실행합니다. 설치 후 폴더를 유지하세요. 새 버전은 같은 위치에 새 ZIP을 풀고 설치 명령을 다시 실행하세요.

```sh
codex plugin marketplace add "$PWD"
codex plugin add web-brief@pokit-web
codex plugin list --marketplace pokit-web
```

## 삭제

```sh
codex plugin remove web-brief@pokit-web
codex plugin marketplace remove pokit-web
```

두 번째 명령은 이 마켓플레이스 전체를 목록에서 지웁니다. 같은 목록의 다른 플러그인도 사용 중이라면 생략하세요.

## 변경 이력

- 0.2.0 · Storybook 근거, 빈 화면·실패 복구·키보드 검토, POKIT JSON 검사와 GitHub 설치 경로를 추가했습니다.
- 0.1.0 · 디자인 시스템 기반 기획서와 POKIT JSON 예제를 제공합니다.
