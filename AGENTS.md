# AGENTS.md

## 목적

이 프로젝트에서 Codex는 토큰 사용량을 최소화하면서 정확하게 코딩한다.

핵심 원칙:

1. 전체 파일을 무작정 읽지 않는다.
2. 먼저 Serena MCP의 심볼/참조/개요 검색을 사용한다.
3. 필요한 파일과 필요한 함수/클래스/컴포넌트만 읽는다.
4. 수정 전에는 변경 범위를 짧게 정리한다.
5. 수정 후에는 최소 검증을 실행한다.
6. 불확실하면 추측하지 말고 관련 심볼, 타입, 호출부를 먼저 확인한다.

## 기본 작업 방식

Codex는 모든 작업을 다음 순서로 진행한다.

### 1. 요구사항 압축

작업을 시작하면 먼저 사용자의 요청을 짧게 정리한다.

- 무엇을 바꿀지
- 어느 기능에 영향이 있는지
- 수정 대상이 코드인지, 설정인지, 문서인지
- 테스트 또는 실행 확인이 필요한지

불필요하게 긴 계획은 작성하지 않는다.

### 2. 검색 우선순위

코드 검색은 기본적으로 Serena MCP를 우선 사용한다.

우선순위:

1. Serena 심볼 검색
2. Serena 파일 개요 / symbol overview
3. Serena 참조 검색 / find references
4. Serena 선언부 이동 / find declaration
5. Serena 구현체 검색 / find implementations
6. 필요한 경우에만 `rg`
7. 마지막 수단으로 전체 파일 읽기

금지:

- 처음부터 대형 파일 전체 읽기
- `src/` 전체를 무작정 훑기
- 같은 파일을 반복해서 통째로 읽기
- 빌드 산출물, 캐시, `node_modules`, `dist`, `build`, `.next`, `.vite`, `.git` 검색

## Serena 사용 규칙

Serena가 사용 가능하면 다음 작업에 반드시 Serena를 우선 사용한다.

### 파일 찾기

파일명을 추측해서 직접 열기 전에 Serena의 파일/심볼 검색을 사용한다.

예:

- 컴포넌트 찾기
- 함수 찾기
- 클래스 찾기
- 타입/interface 찾기
- 상태 관리 store 찾기
- API 호출부 찾기

### 코드 이해

특정 파일을 읽기 전에 먼저 파일 개요를 확인한다.

우선 확인할 것:

- exported symbol
- component/function/class 목록
- import/export 관계
- 주요 타입
- 참조 위치

### 수정 범위 결정

수정 전에 다음을 확인한다.

- 수정할 심볼의 정의 위치
- 해당 심볼을 사용하는 참조 위치
- 타입 영향 범위
- 테스트 파일 존재 여부
- 비슷한 패턴의 기존 구현

### 리팩터링

이름 변경, 함수 분리, 타입 수정, 호출부 변경은 Serena의 심볼 기반 기능을 우선 사용한다.

단순 문자열 치환으로 처리하지 않는다.

## `rg` 사용 규칙

Serena로 충분하지 않을 때만 `rg`를 사용한다.

허용 예시:

```bash
rg "검색어" src
rg --files src
rg "functionName" --glob '!node_modules'
```

금지 또는 주의:

```bash
rg "검색어" .
rg --hidden
rg --search-zip
rg -z
rg --pre
```

`rg`를 사용할 때는 반드시 검색 범위를 제한한다.

좋은 예:

```bash
rg "useGameStore" src
rg "MonsterFactory" src/features
rg "damageFormula" src/game
```

나쁜 예:

```bash
rg "state" .
rg "function" .
```

## 파일 읽기 규칙

파일은 필요한 부분만 읽는다.

우선순위:

1. Serena file overview
2. 관련 symbol body
3. 관련 호출부
4. 관련 타입 정의
5. 필요한 경우에만 전체 파일

대형 파일은 한 번에 전체를 읽지 않는다.

다음 파일은 특별한 이유 없이 읽지 않는다.

- lock 파일
- minified 파일
- generated 파일
- 대형 JSON
- 빌드 결과물
- 로그 파일
- DB dump
- 이미지/바이너리 파일

## 수정 규칙

코드를 수정할 때는 기존 스타일을 따른다.

반드시 지킬 것:

- 기존 폴더 구조 유지
- 기존 네이밍 규칙 유지
- 기존 상태 관리 방식 유지
- 기존 import 스타일 유지
- 기존 타입 정의 방식 유지
- 기존 UI 컴포넌트 패턴 유지

하지 말 것:

- 요청하지 않은 대규모 리팩터링
- 새 라이브러리 임의 추가
- 구조 전체 갈아엎기
- unrelated formatting 변경
- 사용하지 않는 추상화 추가
- 임시 코드 남기기
- 콘솔 로그 남기기

## 정확도 우선 규칙

불확실한 경우 절대 추측으로 수정하지 않는다.

다음 순서로 확인한다.

1. 타입 정의 확인
2. 호출부 확인
3. 비슷한 기존 구현 확인
4. 테스트 확인
5. 설정 파일 확인
6. 실행 결과 확인

특히 다음 작업은 반드시 참조 검색 후 수정한다.

- 함수 시그니처 변경
- 타입/interface 변경
- props 변경
- store/state 구조 변경
- routing 변경
- API 응답 구조 변경
- DB schema 관련 변경

## 토큰 절약 규칙

응답과 작업 로그는 짧게 유지한다.

Codex는 다음 정보를 과하게 출력하지 않는다.

- 전체 파일 내용
- 긴 diff 설명
- 이미 명확한 코드 설명
- 반복적인 진행 보고
- 불필요한 튜토리얼

최종 응답에는 다음만 포함한다.

1. 변경한 파일
2. 핵심 변경 내용
3. 실행한 검증 명령
4. 남은 주의사항

## 검증 규칙

수정 후 가능한 가장 작은 검증부터 실행한다.

우선순위:

1. 타입 체크
2. 관련 단위 테스트
3. 관련 lint
4. 관련 빌드
5. 전체 테스트

## 패키지 설치 규칙

새 패키지는 임의로 설치하지 않는다.

패키지 추가가 필요하면 먼저 다음을 확인한다.

1. 이미 설치된 패키지로 해결 가능한지
2. 기존 프로젝트 패턴과 맞는지
3. 번들 크기나 유지보수 부담이 커지는지
4. 사용자가 명시적으로 원했는지

사용자 허가 없이 실행하지 않는다.

## 보안 규칙

다음 파일은 수정하거나 출력하지 않는다.

- `.env`
- `.env.local`
- `.env.production`
- secret 파일
- private key
- 인증 토큰
- DB 비밀번호
- API key

민감정보가 보이면 응답에 그대로 출력하지 않는다.

## Git 규칙

사용자가 요청하지 않으면 commit, push, branch 생성은 하지 않는다.

허용:

```bash
git status
git diff
git diff --stat
```

위험한 Git 명령은 반드시 사용자 확인 후 실행한다.

## TypeScript / React 프로젝트 규칙

TypeScript에서는 `any`를 피한다.

React에서는 다음을 지킨다.

- 기존 컴포넌트 구조 유지
- props 타입 명확화
- 상태는 기존 상태 관리 방식 사용
- 불필요한 re-render 유발 금지
- 큰 컴포넌트는 요청이 있을 때만 분리

## 게임 프로젝트 규칙

게임 코드에서는 다음을 특히 조심한다.

- 매 프레임 실행되는 코드에 무거운 연산 추가 금지
- 렌더링 루프 안에서 객체 대량 생성 금지
- 충돌 검사, AI, pathfinding은 범위 제한
- entity 수가 많아질 가능성을 고려
- balance 수치는 상수/설정으로 분리
- UI 코드와 게임 로직을 섞지 않기

## 최종 응답 형식

최종 응답은 짧게 작성한다.

형식:

```text
완료.

변경 파일:
- ...

핵심 변경:
- ...

검증:
- ...

주의:
- ...
```

## Global itch.io ZIP Packaging Rule

When creating a ZIP for itch.io:

- Build first, then package the contents of the build output folder, not the folder itself.
- The ZIP root must contain the playable entry file such as `index.html`.
- ZIP entry paths must use forward slashes.
- Never create ZIP entries with Windows backslashes.
- Verify `index.html`, asset references, ZIP paths, and excluded folders after ZIP creation.
