# Mobile and Tablet Baseline

This document fixes the acceptance scenarios and known baseline limitations for
the mobile and tablet expansion. Update the result columns after each phase so
desktop behavior and narrow-screen progress can be compared without changing
the test scope.

## Target environments

| Class | Viewport | Primary browser | Result |
| --- | --- | --- | --- |
| Phone portrait | 390 x 844 | Safari on iOS, Chrome on Android | Not run on device |
| Phone landscape | 844 x 390 | Safari on iOS, Chrome on Android | Not run on device |
| Tablet portrait | 768 x 1024 | Safari on iPadOS, Chrome on Android | Not run on device |
| Tablet landscape | 1024 x 768 | Safari on iPadOS, Chrome on Android | Not run on device |
| Desktop regression | 1440 x 900 or wider | Current Chrome, Safari, or Firefox | Manual run pending |

The first implementation breakpoints are phone below `700px`, tablet from
`700px` through `1099px`, and desktop at `1100px` or wider. These values are an
implementation hypothesis, not part of the permanent product contract; adjust
them only when the representative viewport checks show a concrete layout issue.

## Result vocabulary

- `Pass`: the scenario is usable without a desktop-only input method.
- `Partial`: the outcome is reachable, but an important control is clipped,
  obscured, or requires an awkward workaround.
- `Fail`: the outcome cannot be reached with the available input methods.
- `Not run`: the scenario has not been exercised in that environment.

Record the browser and device or simulator version beside any failure. Include
the first failing action, the visible result, and whether rotating or reloading
changes the outcome.

## Core smoke checklist

Run this checklist at every representative viewport.

### Startup and navigation

- [ ] Open the deployed `/Automata_Playground/` route without a blank page or
      missing asset.
- [ ] Reach Build, Definition, Run, and Activity content without horizontal
      document scrolling.
- [ ] Switch through DFA, NFA, ENFA, PDA, and TM examples.
- [ ] Rotate the viewport once in each direction without losing automaton data,
      the selected model, or a pending Activity confirmation.
- [ ] Open the software keyboard and keep the focused input and its relevant
      action visible.

### Editing

- [ ] Create a state without HTML drag-and-drop.
- [ ] Create a transition and a self-loop without HTML drag-and-drop.
- [ ] Move a state and pan the empty canvas without confusing tap and drag.
- [ ] Edit state start/accept properties without a context-menu gesture.
- [ ] Edit transition symbols or operations without a context-menu gesture.
- [ ] Adjust a transition endpoint and curve, then recover the graph with Fit
      View.
- [ ] Undo and redo each creation or edit as one history action.

### Validation and destructive confirmation

- [ ] Run an invalid automaton and reach every highlighted field or graph item.
- [ ] Trigger a symbol deletion with downstream impact, review affected items,
      and cancel it.
- [ ] Repeat the deletion and confirm it without losing unrelated transition
      data.
- [ ] Keep Confirm and Cancel reachable when the software keyboard is visible.

### Execution and files

- [ ] Enter a string and use Run, Step, Previous, and Stop.
- [ ] Read the result, current configuration, and complete execution log.
- [ ] Save the automaton as JSON.
- [ ] Load the saved JSON and verify model, graph, alphabets, operations, and
      viewport.

## Model-specific checklist

| Model | Required scenario | Phone portrait | Phone landscape | Tablet portrait | Tablet landscape | Desktop |
| --- | --- | --- | --- | --- | --- | --- |
| DFA | Create and run a deterministic transition path | Not run | Not run | Not run | Not run | Not run |
| NFA | Edit multiple symbols and observe multiple configurations | Not run | Not run | Not run | Not run | Not run |
| ENFA | Add and execute an epsilon transition | Not run | Not run | Not run | Not run | Not run |
| PDA | Add/edit/remove an operation and inspect multiple stacks | Not run | Not run | Not run | Not run | Not run |
| TM | Edit tape alphabet, Blank, and an L/R operation | Not run | Not run | Not run | Not run | Not run |
| TM | Follow the head across negative and distant tape positions | Not run | Not run | Not run | Not run | Not run |

For TM, also exercise Accepted & Computable, Accepted & Non-computable,
Rejected, and Unknown. For PDA, include an epsilon expansion and more than one
active configuration.

## Baseline automation

Baseline captured on 2026-08-27 with Node.js 24.18.0, npm 11.16.0, and Vite
7.3.6:

| Check | Baseline result |
| --- | --- |
| `npm test` | Pass: 23 tests in 23 files |
| `npm run build` | Pass: 35 modules transformed |
| `git diff --check` | Pass |
| Browser E2E | Not installed |
| Local browser executable | Not available in the development environment |

The unit suite covers the automata engines, validation, editor state/history,
serialization, operation editors, and execution presentation. It does not cover
DOM layout, pointer gestures, mobile panel navigation, file-picker behavior, or
real-browser rendering.

## Known narrow-screen baseline failures

These items are confirmed by source inspection and must be reproduced on a real
device or simulator when one is available.

### M01: Desktop width is forced on narrow viewports

1. Open the application at `390 x 844`.
2. Inspect the document and attempt to reach both sidebars.

Expected mobile behavior: no document-level horizontal overflow, with the
canvas and all panels reachable through narrow-screen navigation.

Current cause: `body` has `min-width: 1080px` and `overflow: hidden`, while the
workspace always uses the desktop three-column grid. There are no responsive
media queries. This is expected to clip or scale the desktop layout on a phone.

Phase 1 implementation: the forced minimum width was removed and phone/tablet
workspace modes now keep the canvas mounted while switching Build, Definition,
Run, and Activity content. Automated checks pass; representative browser and
device verification remains `Not run`.

### M02: State and transition creation require drag-and-drop

1. Use touch input only.
2. Activate State or Transition in the Elements palette.

Expected mobile behavior: selecting a tool and tapping the canvas creates the
requested graph item.

Current result: palette items are draggable elements and creation is handled by
canvas `drop`; there is no tap tool mode. Mobile HTML drag-and-drop support is
not a reliable product interaction, so both creation scenarios are considered
failed until an explicit tap path exists.

### M03: Property editing requires a context menu

1. Tap a state or transition without using a mouse.
2. Attempt to edit its properties.

Expected mobile behavior: selection exposes an explicit Edit action.

Current result: state taps only report selection, transition taps only show
handles, and both property forms open from `contextmenu`. There is no visible
Edit action. Long-press is not accepted as the primary mobile path.

### M04: Zoom has no touch or button path

1. Open a graph that extends beyond the visible canvas.
2. Try to zoom around part of the graph without a mouse wheel.

Expected mobile behavior: pinch zoom and visible Zoom In, Zoom Out, and Fit View
controls.

Current result: zoom is wired to `wheel`; only Fit View is available as a
button. One-pointer canvas pan already uses Pointer Events, but multi-pointer
gesture ownership and pinch calculations do not exist.

### M05: Mobile viewport constraints are not handled

1. Focus a text field on iOS Safari or Android Chrome.
2. Rotate the device and attempt to reach the related confirmation or execution
   action.

Expected mobile behavior: dynamic viewport height, safe-area padding, panel
scrolling, and a visible focused control/action.

Current cause: the shell uses `100vh`, the top bar has a fixed `72px` row, and
there is no safe-area, `dvh`, orientation, or visual viewport handling.

Phase 1 implementation: the shell now prefers `100dvh`, narrow topbars size
automatically, and narrow navigation/panels include safe-area padding. Software
keyboard behavior still requires real iOS and Android verification and remains
part of Phase 5.

### M06: Desktop column resizing applies at every width

1. Open the application below the desktop breakpoint.
2. Resize or rotate the viewport.

Expected mobile behavior: resizers are hidden and stored desktop widths do not
constrain the narrow layout.

Current result: `setupColumnLayout` always applies both saved pixel widths and
fits them against a desktop canvas minimum. It has no layout-mode guard.

Phase 1 implementation: stored widths and interactive resizers now apply only
in desktop mode. Narrow layouts remove the inline widths, hide the resizers,
and remove them from keyboard navigation. Browser verification remains `Not
run`.

## Phase exit record

| Phase | Exit requirement | Status |
| --- | --- | --- |
| 0 | Scenarios, expected results, automation baseline, and known failures fixed | Complete |
| 1 | Responsive shell and panel navigation usable at all target viewports | Implemented; device verification pending |
| 2 | Tap creation supports state, transition, and self-loop | Not started |
| 3 | Explicit selection and Edit flow removes context-menu dependency | Not started |
| 4 | Pan/pinch/zoom controls work without gesture conflicts | Not started |
| 5 | Touch targets, keyboard focus, safe areas, and software keyboard pass | Not started |
| 6 | PDA/TM execution content remains usable on phones | Not started |
| 7 | Automated/manual regression, documentation, and deployment checks pass | Not started |

## Per-phase working rule

For each phase:

1. Keep desktop behavior and the automaton data model intact.
2. Put new layout or interaction state in a focused module when practical; do
   not grow unrelated global flags in `main.js`.
3. Add Node tests for state transitions and calculations that do not require a
   browser.
4. Run `npm test`, `npm run build`, and `git diff --check`.
5. Run the relevant rows of this checklist at all representative viewports and
   record results before marking the phase complete.
6. Keep any unverified real-device result marked `Not run`; do not infer a pass
   from desktop emulation or source inspection.

## Phase 1 automation record

Captured on 2026-08-27:

| Check | Result |
| --- | --- |
| Responsive mode/state tests | Pass: phone/tablet/desktop boundaries and panel preservation |
| Full `npm test` | Pass: 24 tests in 24 files |
| `npm run build` | Pass: 36 modules transformed |
| `git diff --check` | Pass |

The implementation keeps panel DOM mounted, preserves the selected panel across
resize/orientation changes, exposes arrow-key navigation between panel tabs,
and automatically selects Activity while a destructive confirmation is
pending. Visual layout and software-keyboard results remain unverified because
no browser executable or device simulator is available in this environment.
