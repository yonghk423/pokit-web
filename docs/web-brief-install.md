# Web Brief 0.1.0

웹 프로젝트의 실제 컴포넌트와 화면 흐름을 검토해 한국어 기획서를 작성하는 Codex 스킬입니다. 이 묶음에는 스킬, 예시와 설치 정보만 들어 있습니다. POKIT의 소스나 서버 접근 권한은 필요하지 않습니다.

## 설치

1. ZIP 파일을 풀고 터미널에서 압축을 푼 폴더로 이동합니다. 이 폴더에는 숨김 디렉터리 `.agents`와 `plugins`가 있습니다. 설치 후에도 폴더를 유지하세요.
2. 다음 명령으로 로컬 목록에 추가하고 설치합니다. 같은 이름의 마켓플레이스를 이미 사용 중이면 먼저 경로를 확인하세요.

```sh
codex plugin marketplace add "$PWD"
codex plugin add web-brief@pokit-web
codex plugin list --marketplace pokit-web
```

3. 기획할 웹 저장소에서 새 Codex 대화를 열고 아래처럼 요청합니다.

> $web-brief 글을 나중에 읽을 수 있게 저장하는 기능을 기획해 줘. 기존 화면의 근거와 새 작업, 실패 시 검증 항목을 구분해 줘.

POKIT 웹에서 확인할 때는 [POKIT AI Infra](https://www.pokitstory.com/ko/ai-infra)의 ‘Codex에서 작성한 기획서 가져오기’로 요청문을 복사하세요. 해당 화면의 컴포넌트 목록과 JSON 형식을 맞춰야 가져올 수 있습니다.

이 플러그인은 외부 서비스에 연결하지 않습니다. 실행에는 별도의 Codex 사용 환경이 필요합니다.
