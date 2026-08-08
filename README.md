# Automata Playground

Automata Playground is an interactive browser-based editor and simulator for finite automata, pushdown automata, and Turing machines.

Supported models:

- Deterministic Finite Automaton (DFA)
- Nondeterministic Finite Automaton (NFA)
- Nondeterministic Finite Automaton with epsilon transitions (ENFA)
- Pushdown Automaton (PDA)
- Deterministic single-tape Turing Machine (TM)

You can build an automaton visually, inspect its formal definition, validate it, and follow its execution step by step.

## Getting Started

To run the playground locally:

```bash
npm install
npm run dev
```

Open the local address printed by Vite in your browser.

The application opens with an example DFA. Use the automaton selector in the top toolbar to switch between DFA, NFA, ENFA, PDA, and TM examples.

> Switching the automaton type replaces the current editor contents. Save your work first if you want to keep it.

## Workspace Overview

The workspace has three main areas:

- **Left panel:** state and transition tools, alphabets, and the formal definition
- **Canvas:** the visual graph editor and activity messages
- **Right panel:** input, execution controls, configurations, tape or stack views, and the execution log

Drag either vertical divider to resize the panels. The selected widths are remembered by the browser.

## Building an Automaton

### Add and move states

1. Drag **State** from the Elements panel onto the canvas.
2. Drag a state on the canvas to reposition it.
3. Right-click a state to open its properties.
4. Select or clear **Start state** and **Accept state** as needed.

Only one state can be the start state. Selecting a new start state clears the previous selection.

### Add and connect transitions

1. Drag **Transition** from the Elements panel onto the canvas.
2. Drag each endpoint handle onto a state to connect it.
3. Drag the transition or its center control to adjust its curve.
4. Right-click the transition to edit its symbols or operations.
5. Use **Straighten** in the transition menu when you want to remove its bend.

There can be only one transition in each direction between a pair of states. A single transition can contain multiple symbols or operations.

### Navigate the canvas

- Drag an empty part of the canvas to pan.
- Use the mouse wheel to zoom around the pointer.
- Select **Fit View** to bring the full graph back into view.

## Editing Symbols

Enter a symbol in a symbol field and press **Enter** or type a comma to add it. Symbols must be one character each. Select the **×** on a symbol chip to remove it.

Removing a symbol may also affect transition labels or operations. When that happens, the playground highlights every affected item and asks you to confirm the change. The transition itself is preserved whenever only one of its symbols or operations needs to be removed.

### DFA, NFA, and ENFA

Use **Alphabet Σ** for input symbols. Right-click a transition and select the symbols accepted by that transition.

ENFA transitions may additionally use epsilon (`ε`) without adding epsilon to the input alphabet.

### PDA

PDA mode adds these controls:

- **Stack Alphabet Γ:** symbols that may appear on the stack
- **Initial Stack Symbol:** the symbol initially placed on the stack
- **Stack operations:** rules attached to a transition

Each PDA operation specifies:

- **Input:** the input symbol to consume, or `ε`
- **Pop:** the required symbol at the top of the stack
- **Push:** the string to push after popping; leave it empty for `ε`

Right-click a transition and select **Add operation** to create additional rules. The simulator follows all possible nondeterministic configurations and displays their stacks separately.

### Turing Machine

TM mode adds these controls:

- **Tape Symbols Γ:** every symbol that may appear on the tape
- **Blank Symbol:** a tape symbol that is not part of the input alphabet
- **Tape operations:** rules attached to a transition

Each operation has the form `[read → write]move`, where `move` is `L` or `R`.

Right-click a transition and select **Add operation** to create a rule. The machine is partial and deterministic: for a given state and read symbol, at most one operation may apply.

Deleting the current Blank symbol leaves it unassigned. You may save and reload the machine in this temporary state, but you must select a new Blank symbol before execution.

## Running an Automaton

1. Enter a string in the **Input** field.
2. Select **Run** to execute automatically, or **Step** to advance manually.
3. Use **Previous** to return to an earlier execution snapshot.
4. Use the speed slider to adjust automatic execution.
5. Select **Stop** to leave execution mode and return to editing.

Run and Step validate the current machine before execution. Invalid states, transitions, symbols, or operations are highlighted at their locations. The activity area and execution log provide additional details.

The configuration area shows consumed input and active states. PDA mode also shows every active stack configuration, while TM mode shows the tape, head position, and instantaneous configuration.

## Understanding Results

For DFA, NFA, ENFA, and PDA, execution reports whether the input was accepted, rejected, or could not be decided within the safety limit.

For a Turing machine, execution stops when no operation applies to the current state and tape symbol. The result is accepted only if the machine stops in an accept state. Entering an accept state does not stop the machine when another operation is available.

TM result badges have the following meanings:

- **Accepted & Computable:** accepted with a contiguous output over the input alphabet, with the head at its first symbol
- **Accepted & Non-computable:** accepted, but the final tape does not meet the output conditions
- **Rejected:** stopped outside an accept state
- **Unknown:** the execution safety limit was reached before a final result was known

An empty accepted output is displayed as epsilon (`ε`).

## Saving and Loading

- Select **Save** to download the current automaton as a JSON file.
- Select **Load** to restore a JSON file created by Automata Playground.

The saved file includes the automaton type, alphabets, states, transitions, model-specific operations, canvas geometry, and viewport. Editor states that are temporarily incomplete can still be saved and restored; they must pass validation before they can run.

If a file is invalid or incompatible, loading is cancelled and the current graph is left unchanged.

## Undo, Redo, and Reset

- Use **Undo** and **Redo** in the toolbar for editing history.
- Standard keyboard shortcuts such as `Ctrl+Z`/`Cmd+Z` and redo shortcuts are also supported.
- Select **Reset** to clear the current graph and begin again.

Execution history is separate from editing history. Use **Previous** for execution steps and **Undo** for editor changes.

## Tips

- Start from the built-in example for the model you want to learn.
- Check the **Formal Definition** panel while editing to see how the graph maps to mathematical notation.
- If execution does not begin, follow the highlighted controls and graph elements.
- Save a JSON copy before switching models or making large changes.
- Use Fit View whenever graph elements move outside the visible canvas area.

## Browser Requirements

Use a current desktop browser with JavaScript enabled. MathJax is loaded from a public CDN, so mathematical notation requires an internet connection unless the dependency is hosted locally.

## Development Notes

Implementation details, validation policies, test information, and maintenance notes are kept in [development_context.md](./development_context.md).
