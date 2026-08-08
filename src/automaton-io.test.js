import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAutomatonJson, serializeAutomaton } from './automaton-io.js';

const editorState = {
  selectedType: 'DFA',
  alphabet: ['0', '1'],
  viewport: { x: 0, y: 0, width: 900, height: 560 },
  states: [{
    id: 'node-0', label: 'q_0', x: 10, y: 20,
    isStart: true, isAccept: true, startAngle: Math.PI,
  }],
  transitions: [{
    id: 'edge-0', from: 'node-0', to: 'node-0', symbols: ['0', '1'],
    x1: 1, y1: 2, cx: 3, cy: 4, x2: 5, y2: 6,
  }],
};

const pdaState = {
  selectedType: 'PDA',
  alphabet: ['a', 'b'],
  stackAlphabet: ['Z', 'A'],
  initialStackSymbol: 'Z',
  viewport: { x: 0, y: 0, width: 900, height: 560 },
  states: [
    { id: 'node-0', label: 'q_0', x: 10, y: 20, isStart: true, isAccept: false },
    { id: 'node-1', label: 'q_1', x: 110, y: 20, isStart: false, isAccept: true },
  ],
  transitions: [{
    id: 'edge-0',
    from: 'node-0',
    to: 'node-1',
    symbols: [],
    stackOperations: [{ input: 'a', pop: 'Z', push: 'ZA' }],
    x1: 1,
    y1: 2,
    cx: 3,
    cy: 4,
    x2: 5,
    y2: 6,
  }],
};

const tmState = {
  selectedType: 'TM',
  alphabet: ['0', '1'],
  tapeAlphabet: ['0', '1', '□'],
  blankSymbol: '□',
  viewport: { x: 0, y: 0, width: 900, height: 560 },
  states: [
    { id: 'node-0', label: 'q_0', x: 10, y: 20, isStart: true, isAccept: false },
    { id: 'node-1', label: 'q_1', x: 110, y: 20, isStart: false, isAccept: true },
  ],
  transitions: [{
    id: 'edge-0',
    from: 'node-0',
    to: 'node-1',
    symbols: [],
    tapeOperations: [
      { read: '0', write: '1', move: 'R' },
      { read: '□', write: '□', move: 'L' },
    ],
    x1: 1,
    y1: 2,
    cx: 3,
    cy: 4,
    x2: 5,
    y2: 6,
  }],
};

test('round-trips persisted automaton data', () => {
  const result = parseAutomatonJson(serializeAutomaton(editorState), ['DFA']);
  assert.deepEqual(result, editorState);
});

test('round-trips PDA stack metadata and operations', () => {
  const result = parseAutomatonJson(serializeAutomaton(pdaState), ['PDA']);
  assert.deepEqual(result, pdaState);
});

test('round-trips TM tape metadata and operations', () => {
  const result = parseAutomatonJson(serializeAutomaton(tmState), ['TM']);
  assert.deepEqual(result, tmState);
});

test('round-trips UI-reachable incomplete editor states for every automaton type', () => {
  for (const type of ['DFA', 'NFA', 'ENFA']) {
    const incompleteState = {
      ...editorState,
      selectedType: type,
      states: editorState.states.map((state) => ({ ...state, isStart: false })),
      transitions: editorState.transitions.map((transition) => ({
        ...transition,
        from: null,
        to: null,
        symbols: [],
      })),
    };
    assert.deepEqual(
      parseAutomatonJson(serializeAutomaton(incompleteState), [type]),
      incompleteState,
    );
  }

  const incompletePdaState = {
    ...pdaState,
    stackAlphabet: [],
    initialStackSymbol: '',
    transitions: pdaState.transitions.map((transition) => ({
      ...transition,
      from: null,
      to: null,
      stackOperations: [],
    })),
  };
  assert.deepEqual(
    parseAutomatonJson(serializeAutomaton(incompletePdaState), ['PDA']),
    incompletePdaState,
  );

  const incompleteTmState = {
    ...tmState,
    blankSymbol: '',
    transitions: tmState.transitions.map((transition) => ({
      ...transition,
      from: null,
      to: null,
      tapeOperations: [],
    })),
  };
  assert.deepEqual(
    parseAutomatonJson(serializeAutomaton(incompleteTmState), ['TM']),
    incompleteTmState,
  );
});

test('rejects malformed JSON and unknown state references', () => {
  assert.throws(() => parseAutomatonJson('{', ['DFA']), /not valid JSON/);
  const document = JSON.parse(serializeAutomaton(editorState));
  document.automaton.transitions[0].to = 'missing';
  assert.throws(
    () => parseAutomatonJson(JSON.stringify(document), ['DFA']),
    /unknown target state/,
  );
});

test('rejects unsupported top-level and automaton fields', () => {
  const topLevelDocument = JSON.parse(serializeAutomaton(editorState));
  topLevelDocument.metadata = { author: 'handwritten' };
  assert.throws(
    () => parseAutomatonJson(JSON.stringify(topLevelDocument), ['DFA']),
    /File contains an unsupported field: metadata/,
  );

  const automatonDocument = JSON.parse(serializeAutomaton(editorState));
  automatonDocument.automaton.stackAlphabet = ['Z'];
  assert.throws(
    () => parseAutomatonJson(JSON.stringify(automatonDocument), ['DFA']),
    /Automaton contains an unsupported field: stackAlphabet/,
  );
});

test('rejects unsupported nested schema fields', () => {
  const stateDocument = JSON.parse(serializeAutomaton(editorState));
  stateDocument.automaton.states[0].color = 'red';
  assert.throws(
    () => parseAutomatonJson(JSON.stringify(stateDocument), ['DFA']),
    /State node-0 contains an unsupported field: color/,
  );

  const transitionDocument = JSON.parse(serializeAutomaton(editorState));
  transitionDocument.automaton.transitions[0].weight = 1;
  assert.throws(
    () => parseAutomatonJson(JSON.stringify(transitionDocument), ['DFA']),
    /Transition edge-0 contains an unsupported field: weight/,
  );

  const viewportDocument = JSON.parse(serializeAutomaton(editorState));
  viewportDocument.viewport.zoom = 2;
  assert.throws(
    () => parseAutomatonJson(JSON.stringify(viewportDocument), ['DFA']),
    /Viewport contains an unsupported field: zoom/,
  );
});

test('rejects unsupported PDA stack operation fields', () => {
  const document = JSON.parse(serializeAutomaton(pdaState));
  document.automaton.transitions[0].stackOperations[0].note = 'invalid';
  assert.throws(
    () => parseAutomatonJson(JSON.stringify(document), ['PDA']),
    /stack operation 0 contains an unsupported field: note/,
  );
});

test('rejects unsupported TM tape operation fields', () => {
  const document = JSON.parse(serializeAutomaton(tmState));
  document.automaton.transitions[0].tapeOperations[0].note = 'invalid';
  assert.throws(
    () => parseAutomatonJson(JSON.stringify(document), ['TM']),
    /tape operation 0 contains an unsupported field: note/,
  );
});

test('rejects symbols outside the alphabet', () => {
  const document = JSON.parse(serializeAutomaton(editorState));
  document.automaton.transitions[0].symbols.push('x');
  assert.throws(
    () => parseAutomatonJson(JSON.stringify(document), ['DFA']),
    /invalid symbol/,
  );
});

test('allows epsilon transitions only for ENFA files', () => {
  const document = JSON.parse(serializeAutomaton(editorState));
  document.automaton.type = 'ENFA';
  document.automaton.transitions[0].symbols = ['ε'];
  const result = parseAutomatonJson(JSON.stringify(document), ['DFA', 'ENFA']);
  assert.deepEqual(result.transitions[0].symbols, ['ε']);

  document.automaton.type = 'NFA';
  assert.throws(
    () => parseAutomatonJson(JSON.stringify(document), ['DFA', 'NFA', 'ENFA']),
    /invalid symbol/,
  );
});

test('rejects epsilon inside the input alphabet', () => {
  const document = JSON.parse(serializeAutomaton(editorState));
  document.automaton.type = 'ENFA';
  document.automaton.alphabet.push('ε');
  assert.throws(
    () => parseAutomatonJson(JSON.stringify(document), ['ENFA']),
    /must not be included/,
  );
});

test('rejects handwritten JSON with invalid transition endpoint types', () => {
  const document = JSON.parse(serializeAutomaton(editorState));
  document.automaton.transitions[0].from = 0;
  assert.throws(
    () => parseAutomatonJson(JSON.stringify(document), ['DFA']),
    /invalid source state/,
  );
});

test('rejects handwritten JSON with multiple start states', () => {
  const document = JSON.parse(serializeAutomaton(editorState));
  document.automaton.states.push({
    id: 'node-1',
    label: 'q_1',
    x: 30,
    y: 40,
    isStart: true,
    isAccept: false,
  });
  assert.throws(
    () => parseAutomatonJson(JSON.stringify(document), ['DFA']),
    /Only one state/,
  );
});

test('rejects handwritten JSON with duplicate directed transitions', () => {
  const document = JSON.parse(serializeAutomaton(editorState));
  document.automaton.transitions.push({
    ...document.automaton.transitions[0],
    id: 'edge-1',
    symbols: [],
  });
  assert.throws(
    () => parseAutomatonJson(JSON.stringify(document), ['DFA']),
    /duplicates an existing directed state pair/,
  );
});

test('rejects handwritten JSON with duplicate transition symbols', () => {
  const document = JSON.parse(serializeAutomaton(editorState));
  document.automaton.transitions[0].symbols = ['0', '0'];
  assert.throws(
    () => parseAutomatonJson(JSON.stringify(document), ['DFA']),
    /duplicate symbols/,
  );
});

test('rejects handwritten JSON with non-array transition symbols', () => {
  const document = JSON.parse(serializeAutomaton(pdaState));
  document.automaton.transitions[0].symbols = 'a';
  assert.throws(
    () => parseAutomatonJson(JSON.stringify(document), ['PDA']),
    /symbols must be an array/,
  );
});

test('rejects handwritten JSON with type-inconsistent transition fields', () => {
  const dfaDocument = JSON.parse(serializeAutomaton(editorState));
  dfaDocument.automaton.transitions[0].stackOperations = [];
  assert.throws(
    () => parseAutomatonJson(JSON.stringify(dfaDocument), ['DFA']),
    /unsupported field: stackOperations/,
  );

  const pdaDocument = JSON.parse(serializeAutomaton(pdaState));
  pdaDocument.automaton.transitions[0].symbols = ['a'];
  assert.throws(
    () => parseAutomatonJson(JSON.stringify(pdaDocument), ['PDA']),
    /must not contain input symbols/,
  );

  const tmDocument = JSON.parse(serializeAutomaton(tmState));
  tmDocument.automaton.transitions[0].symbols = ['0'];
  assert.throws(
    () => parseAutomatonJson(JSON.stringify(tmDocument), ['TM']),
    /must not contain symbols outside tape operations/,
  );
});

test('rejects handwritten PDA JSON with invalid initial stack symbol', () => {
  const document = JSON.parse(serializeAutomaton(pdaState));
  document.automaton.initialStackSymbol = 'X';
  assert.throws(
    () => parseAutomatonJson(JSON.stringify(document), ['PDA']),
    /must belong to the stack alphabet/,
  );
});

test('rejects handwritten PDA JSON with invalid stack operations', () => {
  const document = JSON.parse(serializeAutomaton(pdaState));
  document.automaton.transitions[0].stackOperations = [null];
  assert.throws(
    () => parseAutomatonJson(JSON.stringify(document), ['PDA']),
    /invalid stack operation/,
  );

  document.automaton.transitions[0].stackOperations = [{ input: 'a', pop: 'Z', push: 'ZX' }];
  assert.throws(
    () => parseAutomatonJson(JSON.stringify(document), ['PDA']),
    /pushes a symbol outside/,
  );
});

test('rejects handwritten TM JSON with invalid tape metadata', () => {
  const missingInputSymbol = JSON.parse(serializeAutomaton(tmState));
  missingInputSymbol.automaton.tapeAlphabet = ['0', '□'];
  assert.throws(
    () => parseAutomatonJson(JSON.stringify(missingInputSymbol), ['TM']),
    /input alphabet must be contained/,
  );

  const blankInInput = JSON.parse(serializeAutomaton(tmState));
  blankInInput.automaton.alphabet.push('□');
  assert.throws(
    () => parseAutomatonJson(JSON.stringify(blankInInput), ['TM']),
    /blank symbol must not belong/,
  );

  const blankOutsideTape = JSON.parse(serializeAutomaton(tmState));
  blankOutsideTape.automaton.blankSymbol = 'B';
  assert.throws(
    () => parseAutomatonJson(JSON.stringify(blankOutsideTape), ['TM']),
    /blank symbol must belong/,
  );
});

test('rejects handwritten TM JSON with invalid tape operations', () => {
  const invalidRead = JSON.parse(serializeAutomaton(tmState));
  invalidRead.automaton.transitions[0].tapeOperations[0].read = 'X';
  assert.throws(
    () => parseAutomatonJson(JSON.stringify(invalidRead), ['TM']),
    /reads a symbol outside/,
  );

  const invalidWrite = JSON.parse(serializeAutomaton(tmState));
  invalidWrite.automaton.transitions[0].tapeOperations[0].write = 'X';
  assert.throws(
    () => parseAutomatonJson(JSON.stringify(invalidWrite), ['TM']),
    /writes a symbol outside/,
  );

  const invalidMove = JSON.parse(serializeAutomaton(tmState));
  invalidMove.automaton.transitions[0].tapeOperations[0].move = 'S';
  assert.throws(
    () => parseAutomatonJson(JSON.stringify(invalidMove), ['TM']),
    /invalid head movement/,
  );
});
