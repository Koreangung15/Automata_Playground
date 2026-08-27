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

Load 시 지원하지 않는 field/type/version, 잘못된 ID 및 endpoint, type에 맞지 않는 operation, alphabet 범위를 벗어난 symbol 등 UI 편집으로 만들 수 없는 상태를 거부합니다. UI에서 도달 가능한 임시 invalid state는 Save/Load를 허용하고, 모델의 실행 가능성, transition completeness, 결정성 및 runtime warning은 Load가 아니라 Validate 단계에서 다룹니다.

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

## 모바일·태블릿 대응 계획

### 목표와 범위

- 휴대폰과 태블릿에서 DFA, NFA, ENFA, PDA, TM을 생성·편집·검증·실행할 수 있게 합니다.
- 데스크톱의 3열 작업 공간은 유지하고, 좁은 화면에서는 캔버스를 중심으로 패널을 전환하는 구조를 사용합니다.
- 마우스 전용인 drag-and-drop, 우클릭, wheel 동작에는 명시적인 터치 대체 수단을 제공합니다.
- automaton state, 실행 엔진, validation 정책, JSON 저장 형식은 변경하지 않는 것을 기본 원칙으로 합니다.
- 모바일 대응을 이유로 데스크톱 단축키, 열 크기 조절, 정밀한 transition geometry 편집 기능을 제거하지 않습니다.

### 대상 화면과 기본 레이아웃

초기 구현에서는 다음 세 구간을 기준으로 하되, 실제 기기 smoke test 결과에 따라 경계값을 조정합니다.

- Desktop (`>= 1100px`): 현재의 좌측 패널/캔버스/우측 패널 3열 구조
- Tablet (`700px–1099px`): 캔버스와 선택된 보조 패널의 2영역 구조
- Phone (`< 700px`): 캔버스 1영역과 하단 또는 overlay 패널 구조

좁은 화면의 패널은 다음 navigation 단위로 묶습니다.

- `Build`: Elements, Input Symbols, Stack/Tape Symbols
- `Definition`: Formal Definition
- `Run`: 실행 입력, controls, configuration, tape/stack viewer, log
- `Activity`: 오류, 경고, 삭제 영향과 Confirm/Cancel. 확인이 필요한 동안에는 자동으로 노출

상단 toolbar는 작은 화면에서 automaton selector와 핵심 파일/편집 action이 겹치지 않도록 줄바꿈 또는 overflow menu를 사용합니다. 캔버스는 항상 최소 작업 높이를 확보하고, 가상 키보드가 나타나도 현재 입력 control과 확인 action에 접근할 수 있어야 합니다.

### Phase 0. 기준선과 실기기 시나리오 고정

- 대표 viewport를 Phone portrait `390×844`, Phone landscape `844×390`, Tablet portrait `768×1024`, Tablet landscape `1024×768`로 정합니다.
- Chrome/Android와 Safari/iOS/iPadOS를 우선 지원 대상으로 정합니다.
- 각 화면에서 초기 로드, model 전환, state/transition 생성, 속성 편집, Run/Step/Stop, Save/Load 시나리오를 체크리스트로 만듭니다.
- 기존 desktop smoke test를 먼저 실행해 이후 변경의 회귀 기준을 확보합니다.

완료 기준:

- 화면 크기별 필수 시나리오와 기대 결과가 문서 또는 테스트 체크리스트로 고정되어 있음
- 현재 모바일에서 실패하거나 사용하기 어려운 동작이 재현 절차와 함께 목록화되어 있음

### Phase 1. 반응형 레이아웃 기반

- `src/app-template.js`에 좁은 화면용 panel navigation과 접근 가능한 label/state를 추가합니다.
- `src/styles.css`에 breakpoint별 workspace 배치, toolbar wrapping, safe-area inset, scroll 영역을 추가합니다.
- `src/column-layout.js`는 desktop에서만 resizer와 저장 폭을 적용하고, tablet/phone에서는 고정 폭 계산이 overflow를 만들지 않도록 분기합니다.
- viewport 변경과 orientation 변경 시 현재 열린 panel과 canvas 크기를 보존하고 graph viewport를 불필요하게 초기화하지 않습니다.
- panel을 열고 닫아도 Activity의 pending confirmation과 입력 중인 operation 값이 사라지지 않게 합니다.

완료 기준:

- 대표 viewport에서 문서 전체에 가로 스크롤이 생기지 않음
- toolbar, canvas, panel navigation이 서로 겹치지 않음
- Phone에서 canvas와 Build/Definition/Run/Activity에 모두 접근 가능
- Desktop 3열 layout 및 저장된 column width 동작에 회귀가 없음

### Phase 2. 터치 친화적 생성 도구

- 기존 desktop drag-and-drop을 유지하면서 `State`와 `Transition`에 tap 기반 tool mode를 추가합니다.
- State tool 선택 후 canvas를 탭하면 해당 위치에 state를 생성합니다.
- Transition tool 선택 후 시작 state와 도착 state를 차례로 탭하면 transition을 생성합니다.
- 선택된 tool, transition의 시작 state, 취소 방법을 canvas와 Activity에 명확히 표시합니다.
- 중복 transition, self-loop, 빈 공간 탭, panel 전환, Escape/취소 버튼을 포함한 상태 전이를 정의합니다.
- tool mode는 생성 완료 후 해제하는 single-use 방식을 우선 적용하되, 반복 생성 필요성은 실사용 결과로 재검토합니다.

완료 기준:

- drag-and-drop 없이 state와 일반 transition/self-loop를 만들 수 있음
- 잘못 시작한 transition 생성을 화면 내 control로 취소할 수 있음
- 생성 작업이 Undo/Redo history에 기존과 동일한 단위로 기록됨
- desktop drag-and-drop 생성 방식이 계속 동작함

### Phase 3. 선택과 속성 편집에서 우클릭 제거

- state/transition을 탭하면 선택하고, 선택 대상에 `Edit` action을 표시합니다.
- 터치에서는 우클릭 대신 명시적인 Edit 버튼을 기본 경로로 사용합니다. long-press는 보조 동작으로만 검토해 브라우저 기본 text selection/context menu와 충돌을 피합니다.
- 빈 canvas 탭, 다른 객체 탭, panel 닫기 시 selection과 편집 panel의 유지/해제 규칙을 통일합니다.
- state 이동과 단순 탭을 movement threshold로 구분해 드래그 종료 시 메뉴가 잘못 열리지 않게 합니다.
- transition endpoint와 curve control은 선택된 transition에만 표시하고 터치 hit area를 시각 요소보다 크게 둡니다.

완료 기준:

- 우클릭 없이 state의 start/accept 속성과 transition symbol/operation을 편집 가능
- 탭, 드래그, canvas pan이 서로 오인되지 않음
- PDA/TM operation 추가·수정·삭제와 validation highlight 위치 이동이 정상 동작

### Phase 4. Canvas 제스처와 viewport control

- 현재 pointer 기반 state 이동, transition geometry 조절, 빈 canvas pan을 touch pointer에서도 일관되게 동작시킵니다.
- 두 pointer 사이 거리와 중심점을 이용한 pinch zoom을 추가하고, zoom 중심이 손가락 사이에 유지되게 합니다.
- pinch 중 state drag나 canvas pan이 동시에 실행되지 않도록 gesture ownership을 둡니다.
- wheel을 사용할 수 없는 환경을 위해 Zoom In, Zoom Out, Fit View 버튼을 항상 접근 가능한 위치에 제공합니다.
- 브라우저 page scroll/zoom 차단은 graph canvas 내부에서 편집 제스처가 활성화된 동안에만 최소 범위로 적용합니다.

완료 기준:

- 한 손가락 빈 공간 drag로 pan, 두 손가락으로 zoom 가능
- state/transition 조작 중 페이지 자체가 의도치 않게 스크롤되지 않음
- browser navigation gesture와 충돌이 심한 화면 가장자리에서도 복구 가능한 버튼 경로가 있음
- Fit View로 화면 밖 객체를 다시 찾을 수 있음

### Phase 5. 터치 크기, 키보드와 접근성

- 주요 button, symbol chip 제거 버튼, transition handle의 hit area를 최소 약 `44×44px` 기준으로 조정합니다.
- hover에만 의존하는 설명과 상태는 focus, selected, pressed 상태에서도 확인 가능하게 합니다.
- panel navigation에는 `aria-selected` 또는 `aria-expanded`를 적용하고 keyboard focus 순서를 DOM 표시 순서와 맞춥니다.
- dialog/context panel이 열리면 초점을 내부로 이동하고 닫힐 때 원래 선택 대상으로 복귀시킵니다.
- input에는 적절한 `inputmode`, 자동 확대가 발생하지 않는 글자 크기, 가상 키보드 위로 보이는 action 배치를 적용합니다.
- notch/home indicator가 있는 기기를 위해 `env(safe-area-inset-*)`를 필요한 고정 UI에 반영합니다.

완료 기준:

- 핵심 편집과 실행 흐름에 작은 터치 목표가 남아 있지 않음
- 키보드만으로 기존 desktop 조작이 가능하고 focus indicator가 보임
- iOS에서 입력 focus 시 레이아웃이 깨지거나 주요 확인 버튼이 영구적으로 가려지지 않음

### Phase 6. 실행 화면과 복잡한 모델 최적화

- Run panel에서 Input과 Run/Step/Previous/Stop을 먼저 보이고 configuration/log는 접을 수 있게 합니다.
- PDA의 여러 stack configuration은 세로 card 또는 가로 scroll 중 실제 가독성이 높은 방식을 선택합니다.
- TM tape viewer는 좁은 화면에서도 head cell을 중심으로 추적하되 사용자가 수동 scroll 중일 때 자동 추적 재개 규칙을 명확히 합니다.
- 긴 Formal Definition, transition table, execution log에는 해당 panel 내부 scroll을 적용해 전체 page 폭을 늘리지 않게 합니다.
- 실행 중 Build panel 접근을 막을지, 접근은 허용하되 editing control을 disabled로 표시할지 현재 desktop 정책과 일치시킵니다.

완료 기준:

- 모든 automaton type에서 입력부터 최종 결과 확인까지 Phone portrait로 수행 가능
- PDA stack과 TM tape/configuration이 잘리더라도 scroll을 통해 전체 내용을 확인 가능
- 자동 실행 중 Stop이 항상 한 번의 panel 전환 이내에서 접근 가능

### Phase 7. 테스트, 문서와 배포

- layout과 interaction 로직을 작은 module로 분리하고 가능한 상태 전이는 Node test로 검증합니다.
- 최소 범위의 브라우저 E2E 도입을 검토하며, 도입 시 대표 viewport별 핵심 happy path와 panel 전환을 자동화합니다.
- 실제 Android phone, iPhone 또는 iOS simulator, iPad 크기에서 manual smoke test를 수행합니다.
- README의 Browser Requirements와 조작 안내를 desktop/mobile로 나누고, 지원하지 않는 제스처가 있으면 명시합니다.
- 각 phase는 `npm test`, `npm run build`, `git diff --check`를 통과한 뒤 GitHub Pages preview 또는 배포 환경에서 확인합니다.

최종 완료 기준:

- Phone/Tablet/Desktop 대표 viewport에서 DFA 생성·실행·저장·불러오기 성공
- NFA/ENFA의 복수/epsilon transition 편집과 실행 성공
- PDA stack operation과 TM tape operation 편집 및 실행 성공
- Undo/Redo, validation highlight, Activity Confirm/Cancel에 viewport별 회귀가 없음
- 새로고침, orientation 변경, 가상 키보드 표시 후에도 현재 automaton 데이터가 손실되지 않음
- GitHub Pages의 `/Automata_Playground/` 경로에서 asset과 interaction이 정상 동작

### 예상 변경 파일과 책임 분리

- `src/styles.css`: breakpoint, responsive workspace, touch target, safe area
- `src/app-template.js`: mobile panel navigation과 명시적 Edit/zoom control markup
- `src/column-layout.js`: desktop resizer와 narrow layout mode 분리
- `src/main.js`: tool mode, selection, pointer/gesture 연결. 기능이 커지면 아래 module로 분리
- 신규 `src/responsive-layout.js`: breakpoint/layout mode와 panel selection 관리 후보
- 신규 `src/canvas-gestures.js`: tap/drag/pan/pinch 판별과 gesture ownership 관리 후보
- 신규 `src/editor-tools.js`: State/Transition tap 생성 상태 machine 후보
- 각 신규 module의 `*.test.js`: DOM에 덜 의존하는 상태 전이와 geometry 계산 검증

### 구현 순서와 위험 관리

- Phase 1을 먼저 완료해 작은 화면에서 기존 기능을 볼 수 있게 한 뒤 Phase 2–4로 편집 입력을 바꿉니다.
- tap/drag/pinch 판별은 전역 boolean을 늘리지 않고 명시적인 interaction state로 관리합니다.
- CSS breakpoint와 JavaScript `matchMedia` 조건은 한곳의 상수 또는 data attribute 계약으로 맞춰 불일치를 방지합니다.
- mobile panel 전환은 DOM을 재생성하지 않고 표시 상태만 바꿔 입력값, selection, MathJax 결과를 보존합니다.
- `touch-action: none`은 canvas 및 resizer처럼 필요한 요소에만 적용해 일반 panel scroll을 막지 않습니다.
- iOS Safari의 pointer capture, context menu, visual viewport 차이는 별도 실기기 검증 항목으로 둡니다.
- 각 phase를 독립적으로 커밋 가능한 크기로 유지해 회귀 원인을 좁히고 필요하면 단계별로 되돌릴 수 있게 합니다.

## 다음 세션에서 이어갈 작업

### 1. 브라우저 수동 smoke test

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

### 2. smoke test에서 우선 확인할 경계 사례

- 빈 input과 \(\varepsilon\) 계산 결과
- head가 첫 nonblank cell에 없거나 output 중간에 Blank가 있는 경우
- tape-only work symbol이 최종 output에 남은 경우
- accept state에 outgoing operation이 있는 경우
- 현재 `(state, read)` operation이 없어 accept/reject로 정지하는 경우
- Blank symbol 삭제 후 재지정
- 여러 input 오류 또는 여러 결정성 충돌이 동시에 발생하는 경우

### 3. 후속 개선 후보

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
