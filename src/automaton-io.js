const formatName = 'automata-playground';
const formatVersion = 1;
const epsilonSymbol = 'ε';
const epsilonAliases = [epsilonSymbol, 'ϵ'];

export function serializeAutomaton(editorState) {
  return JSON.stringify({
    format: formatName,
    version: formatVersion,
    automaton: {
      type: editorState.selectedType,
      alphabet: [...editorState.alphabet],
      ...(editorState.selectedType === 'PDA' ? {
        stackAlphabet: [...(editorState.stackAlphabet ?? [])],
        initialStackSymbol: editorState.initialStackSymbol ?? '',
      } : {}),
      ...(editorState.selectedType === 'TM' ? {
        tapeAlphabet: [...(editorState.tapeAlphabet ?? [])],
        blankSymbol: editorState.blankSymbol ?? '',
      } : {}),
      states: editorState.states.map(copyState),
      transitions: editorState.transitions.map(copyTransition),
    },
    viewport: { ...editorState.viewport },
  }, null, 2);
}

export function parseAutomatonJson(source, allowedTypes) {
  let document;
  try {
    document = JSON.parse(source);
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }

  if (!isPlainObject(document) || document.format !== formatName) {
    throw new Error('This is not an Automata Playground file.');
  }
  assertKnownKeys(document, ['format', 'version', 'automaton', 'viewport'], 'File');
  if (document.version !== formatVersion) {
    throw new Error(`Unsupported file version: ${document.version}.`);
  }

  const automaton = document.automaton;
  if (!isPlainObject(automaton) || !allowedTypes.includes(automaton.type)) {
    throw new Error('The automaton type is missing or unsupported.');
  }
  validateAutomatonFields(automaton);
  validateAlphabet(automaton.alphabet);
  validatePdaFields(automaton);
  validateTmFields(automaton);
  validateStates(automaton.states);
  validateTransitions(
    automaton.transitions,
    automaton.states,
    automaton.alphabet,
    automaton.type,
    automaton.stackAlphabet ?? [],
    automaton.tapeAlphabet ?? [],
  );
  validateViewport(document.viewport);

  return {
    selectedType: automaton.type,
    alphabet: [...automaton.alphabet],
    ...(automaton.type === 'PDA' ? {
      stackAlphabet: [...(automaton.stackAlphabet ?? [])],
      initialStackSymbol: automaton.initialStackSymbol ?? '',
    } : {}),
    ...(automaton.type === 'TM' ? {
      tapeAlphabet: [...(automaton.tapeAlphabet ?? [])],
      blankSymbol: automaton.blankSymbol ?? '',
    } : {}),
    states: automaton.states.map(copyState),
    transitions: automaton.transitions.map(copyTransition),
    viewport: { ...document.viewport },
  };
}

function validateAutomatonFields(automaton) {
  const commonKeys = ['type', 'alphabet', 'states', 'transitions'];
  const pdaKeys = ['stackAlphabet', 'initialStackSymbol'];
  const tmKeys = ['tapeAlphabet', 'blankSymbol'];
  const modelKeys = automaton.type === 'PDA'
    ? pdaKeys
    : automaton.type === 'TM'
      ? tmKeys
      : [];
  assertKnownKeys(
    automaton,
    [...commonKeys, ...modelKeys],
    'Automaton',
  );
}

function validateAlphabet(alphabet) {
  if (!Array.isArray(alphabet) || new Set(alphabet).size !== alphabet.length) {
    throw new Error('Alphabet must be an array of unique symbols.');
  }
  if (alphabet.some((symbol) => typeof symbol !== 'string' || Array.from(symbol).length !== 1)) {
    throw new Error('Every alphabet symbol must be one character.');
  }
  if (epsilonAliases.some((epsilon) => alphabet.includes(epsilon))) {
    throw new Error('Epsilon must not be included in the input alphabet.');
  }
}

function validatePdaFields(automaton) {
  if (automaton.type !== 'PDA') return;

  validateStackAlphabet(automaton.stackAlphabet ?? []);
  if (typeof (automaton.initialStackSymbol ?? '') !== 'string') {
    throw new Error('PDA initial stack symbol must be a string.');
  }
  if ((automaton.stackAlphabet ?? []).length === 0 && (automaton.initialStackSymbol ?? '') !== '') {
    throw new Error('PDA initial stack symbol must be empty when the stack alphabet is empty.');
  }
  if ((automaton.stackAlphabet ?? []).length > 0 && !automaton.stackAlphabet.includes(automaton.initialStackSymbol)) {
    throw new Error('PDA initial stack symbol must belong to the stack alphabet.');
  }
}

function validateStackAlphabet(stackAlphabet) {
  if (!Array.isArray(stackAlphabet) || new Set(stackAlphabet).size !== stackAlphabet.length) {
    throw new Error('Stack alphabet must be an array of unique symbols.');
  }
  if (stackAlphabet.some((symbol) => typeof symbol !== 'string' || Array.from(symbol).length !== 1)) {
    throw new Error('Every stack alphabet symbol must be one character.');
  }
  if (epsilonAliases.some((epsilon) => stackAlphabet.includes(epsilon))) {
    throw new Error('Epsilon must not be included in the stack alphabet.');
  }
}

function validateTmFields(automaton) {
  if (automaton.type !== 'TM') return;

  validateTapeAlphabet(automaton.tapeAlphabet);
  if (typeof automaton.blankSymbol !== 'string') {
    throw new Error('TM blank symbol must be a string.');
  }
  if (automaton.blankSymbol !== '') {
    if (Array.from(automaton.blankSymbol).length !== 1) {
      throw new Error('TM blank symbol must be empty or one character.');
    }
    if (!automaton.tapeAlphabet.includes(automaton.blankSymbol)) {
      throw new Error('TM blank symbol must belong to the tape alphabet.');
    }
    if (automaton.alphabet.includes(automaton.blankSymbol)) {
      throw new Error('TM blank symbol must not belong to the input alphabet.');
    }
  }
  const tapeSymbols = new Set(automaton.tapeAlphabet);
  if (automaton.alphabet.some((symbol) => !tapeSymbols.has(symbol))) {
    throw new Error('TM input alphabet must be contained in the tape alphabet.');
  }
}

function validateTapeAlphabet(tapeAlphabet) {
  if (!Array.isArray(tapeAlphabet) ||
      new Set(tapeAlphabet).size !== tapeAlphabet.length) {
    throw new Error('Tape alphabet must be an array of unique symbols.');
  }
  if (tapeAlphabet.some((symbol) =>
    typeof symbol !== 'string' || Array.from(symbol).length !== 1)) {
    throw new Error('Every tape alphabet symbol must be one character.');
  }
  if (epsilonAliases.some((epsilon) => tapeAlphabet.includes(epsilon))) {
    throw new Error('Epsilon must not be included in the tape alphabet.');
  }
}

function validateStates(states) {
  if (!Array.isArray(states)) throw new Error('States must be an array.');
  assertUniqueIds(states, 'state');
  if (states.filter((state) => state?.isStart).length > 1) {
    throw new Error('Only one state can be marked as the start state.');
  }
  states.forEach((state) => {
    if (!isPlainObject(state) || typeof state.label !== 'string') {
      throw new Error('Every state must have a label.');
    }
    assertKnownKeys(state, ['id', 'label', 'x', 'y', 'isStart', 'isAccept', 'startAngle'], `State ${state.id}`);
    assertFiniteNumbers(state, ['x', 'y'], `State ${state.id}`);
    if (typeof state.isStart !== 'boolean' || typeof state.isAccept !== 'boolean') {
      throw new Error(`State ${state.id} has invalid flags.`);
    }
    if (state.startAngle !== undefined && !Number.isFinite(state.startAngle)) {
      throw new Error(`State ${state.id} has an invalid start angle.`);
    }
  });
}

function validateTransitions(
  transitions,
  states,
  alphabet,
  automatonType,
  stackAlphabet = [],
  tapeAlphabet = [],
) {
  if (!Array.isArray(transitions)) throw new Error('Transitions must be an array.');
  assertUniqueIds(transitions, 'transition');
  const stateIds = new Set(states.map(({ id }) => id));
  const alphabetSet = new Set(alphabet);
  const stackAlphabetSet = new Set(stackAlphabet);
  const tapeAlphabetSet = new Set(tapeAlphabet);
  if (automatonType === 'ENFA') alphabetSet.add(epsilonSymbol);
  const connectedPairs = new Set();

  transitions.forEach((transition) => {
    if (!isPlainObject(transition)) throw new Error('Every transition must be an object.');
    assertKnownKeys(
      transition,
      automatonType === 'PDA'
        ? ['id', 'from', 'to', 'symbols', 'stackOperations', 'x1', 'y1', 'cx', 'cy', 'x2', 'y2']
        : automatonType === 'TM'
          ? ['id', 'from', 'to', 'symbols', 'tapeOperations', 'x1', 'y1', 'cx', 'cy', 'x2', 'y2']
        : ['id', 'from', 'to', 'symbols', 'x1', 'y1', 'cx', 'cy', 'x2', 'y2'],
      `Transition ${transition.id}`,
    );
    if (transition.from !== null && typeof transition.from !== 'string') {
      throw new Error(`Transition ${transition.id} has an invalid source state.`);
    }
    if (transition.to !== null && typeof transition.to !== 'string') {
      throw new Error(`Transition ${transition.id} has an invalid target state.`);
    }
    if (transition.from !== null && !stateIds.has(transition.from)) {
      throw new Error(`Transition ${transition.id} references an unknown source state.`);
    }
    if (transition.to !== null && !stateIds.has(transition.to)) {
      throw new Error(`Transition ${transition.id} references an unknown target state.`);
    }
    if (transition.from !== null && transition.to !== null) {
      const pair = `${transition.from}\u0000${transition.to}`;
      if (connectedPairs.has(pair)) {
        throw new Error(`Transition ${transition.id} duplicates an existing directed state pair.`);
      }
      connectedPairs.add(pair);
    }
    if (transition.symbols !== undefined && !Array.isArray(transition.symbols)) {
      throw new Error(`Transition ${transition.id} symbols must be an array.`);
    }
    if (automatonType !== 'PDA' && automatonType !== 'TM' &&
        (!Array.isArray(transition.symbols) ||
        transition.symbols.some((symbol) => !alphabetSet.has(symbol)))) {
      throw new Error(`Transition ${transition.id} contains an invalid symbol.`);
    }
    if (automatonType !== 'PDA' && automatonType !== 'TM' &&
        new Set(transition.symbols).size !== transition.symbols.length) {
      throw new Error(`Transition ${transition.id} contains duplicate symbols.`);
    }
    if (automatonType !== 'PDA' && transition.stackOperations !== undefined) {
      throw new Error(`Transition ${transition.id} must not contain stack operations.`);
    }
    if (automatonType === 'PDA' && (transition.symbols ?? []).length > 0) {
      throw new Error(`PDA transition ${transition.id} must not contain input symbols outside stack operations.`);
    }
    if (automatonType === 'PDA' && !Array.isArray(transition.stackOperations)) {
      throw new Error(`Transition ${transition.id} must contain stack operations.`);
    }
    if (automatonType === 'PDA') {
      validateStackOperations(transition.stackOperations, transition.id, alphabetSet, stackAlphabetSet);
    }
    if (automatonType === 'TM' && (transition.symbols ?? []).length > 0) {
      throw new Error(`TM transition ${transition.id} must not contain symbols outside tape operations.`);
    }
    if (automatonType === 'TM' && !Array.isArray(transition.tapeOperations)) {
      throw new Error(`Transition ${transition.id} must contain tape operations.`);
    }
    if (automatonType === 'TM') {
      validateTapeOperations(
        transition.tapeOperations,
        transition.id,
        tapeAlphabetSet,
      );
    }
    assertFiniteNumbers(
      transition,
      ['x1', 'y1', 'cx', 'cy', 'x2', 'y2'],
      `Transition ${transition.id}`,
    );
  });
}

function validateTapeOperations(tapeOperations, transitionId, tapeAlphabetSet) {
  tapeOperations.forEach((operation, index) => {
    if (!isPlainObject(operation)) {
      throw new Error(`Transition ${transitionId} has an invalid tape operation at index ${index}.`);
    }
    assertKnownKeys(
      operation,
      ['read', 'write', 'move'],
      `Transition ${transitionId} tape operation ${index}`,
    );
    if (typeof operation.read !== 'string' ||
        !tapeAlphabetSet.has(operation.read)) {
      throw new Error(`Transition ${transitionId} reads a symbol outside the tape alphabet.`);
    }
    if (typeof operation.write !== 'string' ||
        !tapeAlphabetSet.has(operation.write)) {
      throw new Error(`Transition ${transitionId} writes a symbol outside the tape alphabet.`);
    }
    if (operation.move !== 'L' && operation.move !== 'R') {
      throw new Error(`Transition ${transitionId} has an invalid head movement.`);
    }
  });
}

function validateStackOperations(stackOperations, transitionId, alphabetSet, stackAlphabetSet) {
  stackOperations.forEach((operation, index) => {
    if (!isPlainObject(operation)) {
      throw new Error(`Transition ${transitionId} has an invalid stack operation at index ${index}.`);
    }
    assertKnownKeys(operation, ['input', 'pop', 'push'], `Transition ${transitionId} stack operation ${index}`);
    if (typeof operation.input !== 'string' || (operation.input !== epsilonSymbol && !alphabetSet.has(operation.input))) {
      throw new Error(`Transition ${transitionId} has an invalid stack input symbol.`);
    }
    if (typeof operation.pop !== 'string' || Array.from(operation.pop).length !== 1) {
      throw new Error(`Transition ${transitionId} has an invalid stack pop symbol.`);
    }
    if (!stackAlphabetSet.has(operation.pop)) {
      throw new Error(`Transition ${transitionId} pops a symbol outside the stack alphabet.`);
    }
    if (typeof operation.push !== 'string') {
      throw new Error(`Transition ${transitionId} has an invalid stack push string.`);
    }
    if (Array.from(operation.push).some((symbol) => !stackAlphabetSet.has(symbol))) {
      throw new Error(`Transition ${transitionId} pushes a symbol outside the stack alphabet.`);
    }
  });
}

function validateViewport(viewport) {
  if (!isPlainObject(viewport)) throw new Error('Viewport data is missing.');
  assertKnownKeys(viewport, ['x', 'y', 'width', 'height'], 'Viewport');
  assertFiniteNumbers(viewport, ['x', 'y', 'width', 'height'], 'Viewport');
  if (viewport.width <= 0 || viewport.height <= 0) {
    throw new Error('Viewport dimensions must be positive.');
  }
}

function assertUniqueIds(items, itemName) {
  const ids = items.map((item) => isPlainObject(item) ? item.id : null);
  if (ids.some((id) => typeof id !== 'string' || id.length === 0) ||
      new Set(ids).size !== ids.length) {
    throw new Error(`Every ${itemName} must have a unique ID.`);
  }
}

function assertFiniteNumbers(object, keys, label) {
  if (keys.some((key) => !Number.isFinite(object[key]))) {
    throw new Error(`${label} contains an invalid coordinate.`);
  }
}

function assertKnownKeys(object, allowedKeys, label) {
  const allowed = new Set(allowedKeys);
  const unknownKey = Object.keys(object).find((key) => !allowed.has(key));
  if (unknownKey) {
    throw new Error(`${label} contains an unsupported field: ${unknownKey}.`);
  }
}

function copyState(state) {
  return {
    id: state.id,
    label: state.label,
    x: state.x,
    y: state.y,
    isStart: state.isStart,
    isAccept: state.isAccept,
    ...(Number.isFinite(state.startAngle) ? { startAngle: state.startAngle } : {}),
  };
}

function copyTransition(transition) {
  return {
    id: transition.id,
    from: transition.from,
    to: transition.to,
    symbols: [...(transition.symbols ?? [])],
    ...(transition.stackOperations ? { stackOperations: transition.stackOperations.map((operation) => ({ ...operation })) } : {}),
    ...(transition.tapeOperations ? { tapeOperations: transition.tapeOperations.map((operation) => ({ ...operation })) } : {}),
    x1: transition.x1,
    y1: transition.y1,
    cx: transition.cx,
    cy: transition.cy,
    x2: transition.x2,
    y2: transition.y2,
  };
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
