const defaultViewport = { x: 0, y: 0, width: 900, height: 560 };

export function createInitialEditorState() {
  return createExampleEditorState('DFA');
}

export function createExampleEditorState(type) {
  const example = exampleFactories[type]?.() ?? createEmptyExample(type);
  return {
    selectedType: type,
    sampleInput: example.sampleInput ?? '',
    alphabet: example.alphabet,
    stackAlphabet: example.stackAlphabet ?? [],
    initialStackSymbol: example.initialStackSymbol ?? '',
    tapeAlphabet: example.tapeAlphabet ?? [],
    blankSymbol: example.blankSymbol ?? '',
    viewport: { ...defaultViewport },
    states: example.states,
    transitions: example.transitions,
    contextTarget: null,
    contextMenuAnchor: null,
    selectedTransitionId: null,
    nodeDrag: null,
    transitionDrag: null,
    controlPointDrag: null,
    endpointDrag: null,
    startArrowDrag: null,
    panDrag: null,
    viewportRenderQueued: false,
    boardBoundaryQueued: false,
    suppressNextClick: false,
  };
}

const exampleFactories = {
  DFA: () => ({
    sampleInput: '1010',
    alphabet: ['0', '1'],
    states: [
      createState(0, 270, 280, true, true),
      createState(1, 630, 280, false, false),
    ],
    transitions: [
      createTransition(0, 0, 0, ['0'], 270, 145),
      createTransition(1, 0, 1, ['1'], 450, 220),
      createTransition(2, 1, 1, ['0'], 630, 145),
      createTransition(3, 1, 0, ['1'], 450, 340),
    ],
  }),
  NFA: () => ({
    sampleInput: '101',
    alphabet: ['0', '1'],
    states: [
      createState(0, 180, 280, true, false),
      createState(1, 450, 280, false, false),
      createState(2, 720, 280, false, true),
    ],
    transitions: [
      createTransition(0, 0, 0, ['0', '1'], 180, 135),
      createTransition(1, 0, 1, ['0'], 315, 280),
      createTransition(2, 1, 2, ['1'], 585, 280),
    ],
  }),
  ENFA: () => ({
    sampleInput: 'aaabb',
    alphabet: ['a', 'b'],
    states: [
      createState(0, 180, 280, true, false),
      createState(1, 450, 280, false, false),
      createState(2, 720, 280, false, true),
    ],
    transitions: [
      createTransition(0, 0, 1, ['ε'], 315, 280),
      createTransition(1, 1, 1, ['a'], 450, 135),
      createTransition(2, 1, 2, ['ε'], 585, 280),
      createTransition(3, 2, 2, ['b'], 720, 135),
    ],
  }),
  PDA: () => ({
    sampleInput: 'aaabbb',
    alphabet: ['a', 'b'],
    stackAlphabet: ['Z', 'A'],
    initialStackSymbol: 'Z',
    states: [
      createState(0, 180, 280, true, false),
      createState(1, 450, 280, false, false),
      createState(2, 720, 280, false, true),
    ],
    transitions: [
      createPdaTransition(0, 0, 0, [{ input: 'a', pop: 'Z', push: 'ZA' }, { input: 'a', pop: 'A', push: 'AA' }], 180, 135),
      createPdaTransition(1, 0, 1, [{ input: 'b', pop: 'A', push: '' }], 315, 280),
      createPdaTransition(2, 1, 1, [{ input: 'b', pop: 'A', push: '' }], 450, 135),
      createPdaTransition(3, 1, 2, [{ input: 'ε', pop: 'Z', push: 'Z' }], 585, 280),
    ],
  }),
  TM: () => ({
    sampleInput: '1010',
    alphabet: ['0', '1'],
    tapeAlphabet: ['0', '1', '□'],
    blankSymbol: '□',
    states: [
      createState(0, 180, 280, true, false),
      createState(1, 450, 280, false, false),
      createState(2, 720, 280, false, true),
    ],
    transitions: [
      createTmTransition(0, 0, 0, [
        { read: '0', write: '1', move: 'R' },
        { read: '1', write: '0', move: 'R' },
      ], 180, 145),
      createTmTransition(1, 0, 1, [
        { read: '□', write: '□', move: 'L' },
      ], 315, 280),
      createTmTransition(2, 1, 1, [
        { read: '0', write: '0', move: 'L' },
        { read: '1', write: '1', move: 'L' },
      ], 450, 415),
      createTmTransition(3, 1, 2, [
        { read: '□', write: '□', move: 'R' },
      ], 585, 280),
    ],
  }),
};

function createEmptyExample(type) {
  return {
    type,
    alphabet: ['0', '1'],
    stackAlphabet: [],
    initialStackSymbol: '',
    tapeAlphabet: [],
    blankSymbol: '',
    states: [],
    transitions: [],
  };
}

function createPdaTransition(index, fromIndex, toIndex, stackOperations, cx, cy) {
  return { ...createTransition(index, fromIndex, toIndex, [], cx, cy), stackOperations };
}

function createTmTransition(index, fromIndex, toIndex, tapeOperations, cx, cy) {
  return { ...createTransition(index, fromIndex, toIndex, [], cx, cy), tapeOperations };
}

function createState(index, x, y, isStart, isAccept) {
  return {
    id: `node-${index}`,
    label: `q_${index}`,
    x,
    y,
    isStart,
    isAccept,
    ...(isStart ? { startAngle: Math.PI } : {}),
  };
}

function createTransition(index, fromIndex, toIndex, symbols, cx, cy) {
  return {
    id: `edge-${index}`,
    from: `node-${fromIndex}`,
    to: `node-${toIndex}`,
    symbols,
    x1: cx - 80,
    y1: cy,
    cx,
    cy,
    x2: cx + 80,
    y2: cy,
  };
}
