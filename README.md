# Automata Playground

브라우저에서 DFA, NFA, ENFA, PDA를 편집하고 실행해 볼 수 있는 SVG 기반 오토마타 플레이그라운드입니다. 현재는 시각적 편집과 실행 검증을 중심으로 동작하며, PDA는 비결정적 실행과 stack 시각화를 포함합니다.

## 현재 지원 범위

- DFA, NFA, ENFA 편집과 실행
- PDA 편집과 비결정적 실행
- JSON 저장/불러오기
- SVG 캔버스 기반 노드/전이 편집
- Undo/Redo
- MathJax 기반 수식 렌더링

TM은 로드맵에는 포함되어 있지만 아직 모델/편집/실행이 구현되지 않아 현재 선택 UI와 JSON import 허용 타입에서 제외되어 있습니다.

## 오늘 반영된 내용

### PDA 편집

- 시작 화살표 태그를 `start [Z]` 형태로 표시
- PDA 전이 태그를 `a [X → XX]` 형태로 표시
- `->` 대신 실제 화살표 기호 `→` 사용
- PDA 전용 stack 입력 패널 표시
- stack alphabet을 chip 형태로 추가/삭제/수정
- stack alphabet에 없는 문자는 입력 금지
- Initial Stack Alphabet 항목 지원
- 전이의 push 영역을 카드처럼 클릭해서 수정 가능
- active push 편집 상태를 색으로 강조
- stack alphabet 삭제 시 영향을 받는 stack operation을 먼저 표시하고, 확인 후 해당 operation만 제거
- input alphabet 삭제 시 영향을 받는 transition symbol 또는 PDA stack operation을 먼저 표시하고, 확인 후 제거

### PDA 실행

- PDA를 표준 비결정적 모델로 실행
- 여러 configuration을 동시에 추적
- stack 상태를 실행 중 별도 뷰로 표시
- 입력 문자열에서 현재 읽는 위치를 하이라이트
- 더 이상 가능한 전이가 없으면 조기 종료
- epsilon 관련 과도한 확장을 막기 위한 방어 제한 추가
- 실행 결과를 패널 상단의 색상 배지로 표시

### 실행 패널

- `Animation` 패널명을 `Execution`으로 변경
- 입력, configuration, animation tool, log를 카드 단위로 재배치
- PDA stack 표시 영역 추가
- 실행 결과 상태를 `Ready`, `Running`, `Accepted`, `Rejected`, `Unknown` 등으로 구분

### 레이아웃

- 좌측 Elements/Definition, 중앙 Canvas, 우측 Execution의 3열 구조
- Formal Definition은 좌측 패널 하단에 배치하여 모델 구성 정보를 편집 요소와 함께 확인
- 열 경계 드래그로 폭 조절 가능
- 캔버스와 실행 패널이 서로 과도하게 잠식하지 않도록 반응형 배치
- 처음 로드할 때와 오토마타 전환 시 Fit View 자동 적용
- 캔버스 상단에 Activity 패널을 고정 배치하여 상태 메시지, 경고, 삭제 확인 액션을 표시

### 편집 삭제 정책

- 다른 객체를 함께 삭제하지 않는 작업은 바로 적용
  - 예: 연결 transition이 없는 state 삭제, transition 단독 삭제, 사용되지 않는 alphabet symbol 삭제
- 다른 객체나 operation을 함께 제거해야 하는 작업은 Activity 패널에서 먼저 확인
  - state 삭제 시 연결된 transition이 있으면 state와 transition을 하이라이트하고 확인 후 함께 삭제
  - input alphabet symbol 삭제 시 해당 transition symbol 또는 PDA stack operation을 하이라이트하고 확인 후 제거
  - stack alphabet symbol 삭제 시 해당 PDA stack operation을 하이라이트하고 확인 후 제거
- symbol/stack alphabet 삭제는 transition 자체를 삭제하지 않고, 영향을 받는 symbol 또는 stack operation만 제거

### Activity 패널 polish

- 삭제 확인 메시지를 짧고 일관된 문구로 정리
- 삭제 영향 목록을 대상과 작업 내용이 분리되어 보이도록 개선
- 삭제 확인 취소 시 변경이 없었다는 상태 메시지 표시
- input/stack alphabet 삭제로 영향을 받는 PDA stack operation은 transition 전체가 아니라 해당 operation만 강조
- PDA 전이 라벨을 operation 단위로 나누어 삭제 영향 highlight를 더 정확히 표시
- Activity 목록의 긴 텍스트가 패널 레이아웃을 깨지 않도록 스타일 보강

### 실행 로그 polish

- 실행 로그를 간결한 step trace 중심으로 정리
- 각 step 사이에 빈 줄을 넣어 가독성 개선
- 내부 `edge-*`, `op*` ID는 사용자가 캔버스에서 직접 확인하기 어려우므로 로그에서 제거
- DFA/NFA/ENFA 로그는 읽은 심볼과 상태 변화 중심으로 표시
- PDA 로그는 configuration 변화와 stack operation만 표시
- PDA move 결과에 operation index를 내부적으로 포함하여 필요한 UI 개선의 기반 마련

### 접근성/조작성

- Tab 순회에서 MathJax 요소 제외
- 화살표 키가 캔버스가 아닌 다른 텍스트 입력으로 새지 않도록 포커스 관리
- 특정 패널의 활성 입력 상태를 시각적으로 강조

## 다음 세션에서 할 일

- TM 계획 수립
  - tape alphabet, blank symbol, head movement, transition format, halting semantics 결정
  - JSON schema 확장 범위 결정
  - validation/engine/editor/UI 구현 순서 확정
- TM 계획 이후 구현 착수 여부 결정
- PDA 전이 편집 UX 추가 개선 여부 검토

## 다음 세션 인수인계

현재 개발 방향은 “캔버스 중심 편집 경험을 유지하면서, 기존 DFA/NFA/ENFA/PDA 기능을 안정화한 뒤 새 기능을 추가”하는 것입니다.

### 유지하기로 한 정책

- TM은 아직 선택 UI와 JSON import 허용 타입에서 제외합니다.
- E2E 테스트는 현재 도입하지 않습니다. Playwright 등은 브라우저 바이너리 용량과 설치/실행 시간이 커서, 현 단계에서는 단위 테스트와 수동 확인을 우선합니다.
- 다른 객체나 operation이 함께 사라지는 삭제는 Activity 패널에서 먼저 확인합니다.
  - state 삭제 시 연결 transition이 있으면 confirm + 삭제 영향 highlight
  - input alphabet symbol 삭제 시 transition symbol 또는 PDA stack operation 영향 confirm
  - stack alphabet symbol 삭제 시 PDA stack operation 영향 confirm
- transition 자체는 symbol/stack alphabet 삭제 때문에 자동 삭제하지 않습니다. 영향을 받는 symbol 또는 operation만 제거합니다.
- JSON import는 `format: "automata-playground"`, `version: 1` strict schema로 유지합니다.

### 최근 UI 구조

- 좌측 패널: Elements, Symbols, PDA Stack Alphabets, Formal Definition
- 중앙: Canvas, Activity 패널
- 우측: Execution, Run Controls, Configuration, Log
- Activity 패널은 상태 메시지, 경고, 오류, 삭제 confirm을 담당합니다.
- 삭제 영향 highlight는 validation error highlight와 별도 스타일을 사용합니다.

### 다음 작업 후보

1. TM 설계
   - tape alphabet, blank symbol, head movement, transition format, halting semantics 결정
   - JSON schema 확장과 UI 노출 시점 결정
   - validation, engine, editor state, IO, UI 순서로 나누어 구현 계획 수립

2. PDA operation validation UX 개선
   - transition 단위 highlight를 넘어 context menu 내부 operation row 단위 오류 표시 검토

3. 실행 로그 추가 조정
   - 실제 사용 중 너무 길거나 짧은 로그가 있으면 표현만 추가 조정
   - Activity 패널은 짧은 상태, Execution Log는 간결한 trace로 유지

## 기본 사용법

1. 상단에서 오토마타 종류를 선택합니다.
2. 좌측 패널에서 상태, 전이, 시작/종료 조건을 편집합니다.
3. PDA의 경우 stack alphabet과 initial stack symbol을 먼저 설정합니다.
4. 입력 문자열을 넣고 `Run` 또는 `Step`으로 실행합니다.
5. 필요하면 `Save`/`Load`로 JSON 파일을 주고받습니다.

## 실행

필요한 환경:

- Node.js
- npm

설치와 실행:

```bash
npm install
npm run dev
```

PowerShell 환경에서 `npm` 실행이 막히면 `npm.cmd`를 사용합니다.

```powershell
npm.cmd install
npm.cmd run dev
```

자주 쓰는 명령:

```bash
npm run dev
npm test
npm run build
npm run preview
```

## 저장 형식

`Save`는 `automata-<type>.json` 형식의 파일을 생성합니다. 파일에는 다음 정보가 들어갑니다.

- 오토마타 종류와 버전
- 상태 목록, 시작 상태, 종료 상태
- 전이 정보
- PDA인 경우 stack alphabet, initial stack symbol, stack operation
- 현재 캔버스 뷰 상태

### JSON import 검증 정책

현재 JSON 포맷은 `format: "automata-playground"`, `version: 1`인 strict schema로 취급합니다. Load 시점에는 파일이 앱 내부 편집 상태를 깨뜨리지 않도록, 모델의 이론적 유효성보다 먼저 에디터 불변식을 검증합니다.

Import에서 거부하는 대표적인 경우는 다음과 같습니다.

- 지원하지 않는 타입 또는 버전
- 저장 포맷에 정의되지 않은 임의 필드
- 중복되거나 비어 있는 state/transition ID
- 두 개 이상의 start state
- 존재하지 않는 state를 참조하는 transition
- 같은 방향의 state pair를 중복 연결하는 transition
- alphabet 밖의 transition symbol
- 같은 transition 안의 중복 symbol
- input alphabet 또는 stack alphabet에 epsilon을 직접 포함하는 경우
- 타입에 맞지 않는 필드
  - DFA/NFA/ENFA transition에 `stackOperations`가 있는 경우
  - PDA transition의 일반 `symbols`에 값이 들어 있는 경우
- PDA `initialStackSymbol`, `stackOperations.input/pop/push`가 stack/input alphabet 범위를 벗어나는 경우

반대로 DFA의 transition completeness, NFA/ENFA/PDA의 실행 가능성, PDA epsilon cycle warning처럼 오토마타 모델 자체의 유효성은 import 단계가 아니라 각 모델 검증 단계에서 처리합니다.

## 프로젝트 구조

- `src/main.js`: UI 이벤트, 렌더링, 실행 흐름
- `src/app-template.js`: 초기 DOM 템플릿
- `src/styles.css`: 레이아웃과 패널 스타일
- `src/editor-state.js`: 편집 상태
- `src/editor-history.js`: Undo/Redo
- `src/graph-model.js`: 그래프 모델
- `src/graph-geometry.js`: 노드/전이 기하 계산
- `src/dfa-validation.js`, `src/nfa-validation.js`, `src/enfa-validation.js`, `src/pda-validation.js`: 모델 검증
- `src/dfa-engine.js`, `src/nfa-engine.js`, `src/enfa-engine.js`, `src/pda-engine.js`: 실행 엔진
- `src/automaton-io.js`: JSON 입출력
- `src/svg-utils.js`: SVG 헬퍼

## 테스트

Node.js 기본 테스트 러너로 검증합니다.

```bash
npm test
```

현재는 JSON 입출력, 편집 상태, DFA/NFA/ENFA/PDA 검증과 실행 흐름에 대한 단위 테스트가 포함되어 있습니다.

브라우저 UI E2E 테스트는 현재 포함하지 않습니다. Playwright 같은 E2E 도구는 브라우저 바이너리 다운로드와 의존성 설치 용량이 크고, 설치/실행 시간이 길어 현재 프로젝트 규모에서는 유지 비용이 더 크다고 판단했습니다. UI 흐름은 우선 단위 테스트와 수동 확인으로 검증합니다.

## 기술 스택

- Vanilla JavaScript (ES modules)
- Vite
- SVG
- MathJax
- Node.js test runner
