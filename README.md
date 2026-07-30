# Automata Playground

브라우저에서 DFA, NFA, ENFA, PDA, TM을 편집하고 실행하는 SVG 기반 오토마타 플레이그라운드입니다. PDA는 비결정적 configuration과 stack을, TM은 단일 tape, head, configuration 및 계산 결과를 시각화합니다.

## 현재 지원 범위

- DFA, NFA, ENFA 편집·검증·실행
- PDA 편집, 비결정적 실행, stack 시각화
- 결정적 단일 tape TM 편집·검증·실행·계산 결과 판정
- JSON 저장/불러오기
- SVG 캔버스 기반 state/transition 편집
- Undo/Redo와 실행 Previous
- MathJax 기반 Formal Definition 및 configuration 표시
- Activity 패널을 통한 보수적인 삭제 Confirm/Cancel
- 모델 및 오류 위치별 validation highlight

## 화면 구성

- 좌측: Elements, Input Symbols, PDA Stack Symbols 또는 TM Tape Symbols, Formal Definition
- 중앙: Canvas와 Activity 패널
- 우측: Execution controls, Input, Configuration, Tape/Stack viewer, Log
- 좌우 열 경계는 드래그 또는 키보드로 조절할 수 있으며 폭은 local storage에 저장됩니다.
- 처음 로드하거나 오토마타 종류를 바꾸면 캔버스에 Fit View를 적용합니다.

## Turing Machine 구현

### 모델과 정지 의미론

TM은 다음 7-tuple을 사용합니다.

\[
M=(Q,\Sigma,\Gamma,\delta,q_0,B,F)
\]

- \(\Sigma \subseteq \Gamma\)
- \(B \in \Gamma\), \(B \notin \Sigma\)
- \(\delta:Q\times\Gamma\rightharpoonup Q\times\Gamma\times\{L,R\}\)
- 동일한 `(state, read symbol)`에는 operation이 0개 또는 1개만 존재하는 부분 결정 함수입니다.
- 현재 `(state, read symbol)`에 적용할 operation이 없으면 정지합니다.
- 정지한 state가 \(F\)에 속하면 Accepted, 아니면 Rejected입니다.
- Accept state에도 outgoing operation을 둘 수 있으며, accept state에 진입했다는 이유만으로 즉시 정지하지 않습니다.
- 실행 제한에 도달해 정지 여부를 판단하지 못하면 Unknown입니다.

### Tape와 configuration

- Tape는 nonblank cell만 저장하는 sparse `Map<position, symbol>`로 구현되어 음수 위치를 지원합니다.
- 읽지 않은 위치는 지정된 Blank symbol로 해석합니다.
- Transition operation은 `[read → write]move` 형식으로 표시합니다.
- Configuration은 MathJax 수식으로 표시하며 현재 head 위치에 state를 삽입해 표현합니다.
- Tape viewer는 head와 모든 nonblank 위치를 포함하도록 동적으로 확장됩니다.
- 유효 symbol 영역 양쪽에 균형 잡힌 Blank 여백을 배치합니다.
- 실행 중에는 head가 viewport 중앙에 남도록 tape scroll이 자동 추적합니다.

### Turing-computable 결과

TM이 Accepted인 것과 tape가 \(\Sigma^*\)의 계산 결과를 나타내는지를 별도로 판정합니다.

Accepted 상태에서 다음 조건을 모두 만족하면 Computable입니다.

- nonblank tape가 비어 있으면 결과는 \(\varepsilon\)
- 비어 있지 않으면 head가 첫 번째 nonblank cell을 가리킴
- 첫 번째 cell부터 마지막 nonblank cell까지 빈틈없이 연속됨
- 결과 구간의 모든 symbol이 input alphabet \(\Sigma\)에 속함

결과 배지는 다음 문구를 사용합니다.

- `Accepted & Computable`
- `Accepted & Non-computable`
- `Rejected`
- `Unknown`

### Tape alphabet과 Blank 편집

- Tape Symbols는 TM에서만 표시합니다.
- Blank 선택지는 \(\Gamma-\Sigma\)에 속한 symbol만 제공합니다.
- 현재 Blank로 지정된 tape symbol을 삭제하면 다른 symbol을 자동 지정하지 않고 Blank를 미지정 상태로 둡니다.
- 이후 Validate/Run에서 `MISSING_BLANK_SYMBOL` 오류로 실행을 차단합니다.
- tape symbol 삭제가 input symbol, Blank 또는 operation에 영향을 주면 Activity에서 대상을 먼저 강조하고 Confirm/Cancel을 받습니다.
- 삭제를 확인해도 transition 자체는 유지하며 영향받은 tape operation만 제거합니다.

### TM validation highlight

- 시작 state가 없으면 State 도구와 캔버스를, 여러 개면 해당 state들을 강조
- 연결되지 않은 transition은 edge와 잘못된 endpoint를 강조
- `Σ`의 symbol이 `Γ`에 없으면 Tape Symbols 영역과 해당 input symbol chip을 강조
- Blank 미지정 또는 잘못된 Blank는 Blank select와 관련 symbol 영역을 강조
- Blank가 `Σ`에도 있으면 Blank select, input symbol chip, tape symbol chip을 강조
- operation이 없으면 해당 edge와 `Add operation` 버튼을 강조
- 잘못된 read/write/move는 operation과 정확한 control을 강조
- 동일한 `(state, read)` operation이 중복되면 충돌한 양쪽 operation과 Read control을 강조
- 실행 input에 `Σ` 밖의 문자가 있으면 String 입력란과 정확한 tape cell/index를 강조
- 긴 input의 오류 cell이 화면 밖에 있으면 첫 번째 오류 위치로 자동 scroll

## PDA 구현

- 표준 비결정적 PDA로 여러 configuration을 동시에 추적합니다.
- Stack Symbols와 Initial Stack Symbol을 편집할 수 있습니다.
- Operation은 input/pop/push 단위로 편집하며 push는 \(\varepsilon\)을 허용합니다.
- 실행 중 각 configuration의 stack과 현재 input 위치를 표시합니다.
- 가능한 operation이 없으면 조기 종료하고, 과도한 epsilon 확장은 방어 제한 후 Unknown으로 처리합니다.
- Stack/Input symbol 삭제로 operation이 영향을 받으면 Activity에서 대상 operation을 먼저 강조하고 확인 후 제거합니다.
- validation error와 growing epsilon cycle warning은 operation 및 개별 field 단위로 표시합니다.

## 공통 편집 정책

- 다른 객체에 영향이 없는 삭제는 즉시 적용합니다.
- 다른 state, transition, symbol 또는 operation도 사라지는 삭제는 Activity에서 영향을 강조하고 Confirm/Cancel을 받습니다.
- alphabet 삭제 때문에 transition 전체를 자동 삭제하지 않고 해당 symbol 또는 operation만 제거합니다.
- 같은 방향의 state pair에는 transition 하나만 유지합니다. PDA/TM의 여러 규칙은 transition 내부 operation 목록으로 표현합니다.
- Activity에는 짧은 상태와 삭제 확인을, Execution Log에는 간결한 step trace를 표시합니다.

## JSON 저장 형식

JSON은 `format: "automata-playground"`, `version: 1`인 strict schema입니다.

공통으로 다음 정보를 저장합니다.

- automaton type과 format version
- input alphabet
- state와 start/accept 속성
- transition과 canvas geometry
- viewport

PDA는 `stackAlphabet`, `initialStackSymbol`, `stackOperations`를 추가로 저장합니다. TM은 `tapeAlphabet`, `blankSymbol`, `tapeOperations`를 추가로 저장합니다.

Load 시 지원하지 않는 field/type/version, 잘못된 ID 및 endpoint, type에 맞지 않는 operation, alphabet 범위를 벗어난 symbol 등을 거부합니다. 모델의 실행 가능성, transition completeness, 결정성 및 runtime warning은 Load가 아니라 Validate 단계에서 다룹니다.

## 프로젝트 구조

- `src/main.js`: 앱 조립, 그래프 상호작용, 편집 UI와 실행 화면 연결
- `src/app-template.js`: 초기 DOM 템플릿
- `src/styles.css`: 레이아웃, highlight, viewer 스타일
- `src/automaton-runtime.js`: 모델별 validation/create/step adapter
- `src/execution-session.js`: Previous를 위한 실행 snapshot
- `src/execution-presentation.js`: frame, trace, configuration, 결과 배지 표현
- `src/validation-highlights.js`: 오류·경고 위치 수집과 조회
- `src/formal-definition.js`: Formal Definition과 MathJax 렌더링
- `src/activity-panel.js`: 상태 메시지와 삭제 Confirm/Cancel
- `src/column-layout.js`: 열 크기 조절과 저장
- `src/pda-operation-panel.js`: PDA operation 편집
- `src/tm-operation-panel.js`: TM operation 편집
- `src/tm-editor.js`: tape symbol 삭제 영향 분석과 반영
- `src/tm-validation.js`: TM 구조 및 결정성 검증
- `src/tm-engine.js`: sparse tape 실행과 계산 결과 판정
- `src/automaton-io.js`: strict JSON 입출력
- `src/editor-state.js`, `src/editor-history.js`: 편집 상태와 Undo/Redo
- `src/*-validation.js`, `src/*-engine.js`: 각 모델의 검증 및 실행

## 실행과 테스트

필요한 환경은 Node.js와 npm입니다.

```bash
npm install
npm run dev
```

자주 쓰는 명령:

```bash
npm test
npm run build
npm run preview
```

현재 기준선:

- Node.js test runner: 23개 test file 통과
- Vite production build 통과
- JavaScript 구문 검사 통과
- `git diff --check` 통과
- 브라우저 E2E 테스트는 도입하지 않았으며 UI 흐름은 수동 smoke test 대상으로 유지

## 다음 세션에서 이어갈 작업

### 1. 현재 변경사항 checkpoint

- 이번 작업은 아직 커밋하지 않은 상태입니다.
- TM 구현과 기존 모델 리팩터링이 함께 포함되어 있으므로 작업 내용을 검토한 뒤 checkpoint commit을 남깁니다.
- 사용자가 직접 commit하기로 했으므로 자동으로 commit하지 않습니다.

### 2. Blank 미지정 상태의 Save/Load 정책 확정

- 편집 중에는 Blank가 비어 있는 임시 invalid state를 허용합니다.
- Validate/Run은 이를 `MISSING_BLANK_SYMBOL`로 차단합니다.
- strict JSON Load는 유효한 한 글자 Blank와 \(\Gamma\) 포함 여부를 요구합니다.
- 따라서 Blank 미지정 상태에서 Save를 허용할지, Save도 validation으로 차단할지 결정하고 동작과 문구를 일치시켜야 합니다.

### 3. 브라우저 수동 smoke test

자동 E2E를 추가하기 전에 다음 흐름을 실제 브라우저에서 확인합니다.

- DFA/NFA/ENFA/PDA/TM 전환과 각 예제 로드
- TM Tape Symbols/Blank 편집 및 삭제 Confirm/Cancel
- TM operation 추가·삭제와 read/write/move 변경
- TM Run/Step/Previous/Stop 및 L/R 이동, 음수 tape 위치
- 장거리 실행 중 tape head 자동 추적
- 긴 input에서 잘못된 문자 cell 자동 scroll과 highlight
- Accepted & Computable / Accepted & Non-computable / Rejected / Unknown 배지
- PDA operation 편집과 stack configuration
- Undo/Redo, JSON Save/Load, Formal Definition
- state/input/stack/tape symbol 삭제 영향 highlight
- 열 크기 조절과 반응형 레이아웃

### 4. smoke test에서 우선 확인할 경계 사례

- 빈 input과 \(\varepsilon\) 계산 결과
- head가 첫 nonblank cell에 없거나 output 중간에 Blank가 있는 경우
- tape-only work symbol이 최종 output에 남은 경우
- accept state에 outgoing operation이 있는 경우
- 현재 `(state, read)` operation이 없어 accept/reject로 정지하는 경우
- Blank symbol 삭제 후 재지정
- 여러 input 오류 또는 여러 결정성 충돌이 동시에 발생하는 경우

### 5. 후속 개선 후보

- DOM 수준의 operation panel 및 validation highlight 테스트 보강
- `main.js`에서 tape viewer와 validation UI 연결 책임 추가 분리
- 수동 smoke test에서 재현되는 UI 문제 우선 수정
- 필요성이 확인되면 가벼운 브라우저 E2E 범위를 별도 검토

## 다음 세션 인수인계 원칙

- TM의 정지 의미론은 “정의되지 않은 operation에서 정지 후 \(F\) 여부로 accept/reject”를 유지합니다.
- Accept state 진입 즉시 정지시키지 않습니다.
- TM head movement는 `L`과 `R`만 지원합니다.
- TM transition 함수는 partial deterministic이며 `(state, read)`별 operation은 0개 또는 1개입니다.
- Computable 판정은 Accepted 판정과 분리합니다.
- 보수적 삭제 Confirm/Cancel과 영향 대상 highlight 정책을 유지합니다.
- E2E 도입 전까지 단위 테스트, production build, 수동 smoke test를 기준선으로 사용합니다.
