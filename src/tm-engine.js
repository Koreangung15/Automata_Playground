export const tmExecutionLimits = Object.freeze({
  maxSteps: 10000,
});

export function createTmExecution(tm, inputSymbols, limits = {}) {
  const startState = tm.states.find(({ isStart }) => isStart);
  if (!startState) {
    throw new Error('Cannot execute a TM without a start state.');
  }

  const tape = new Map();
  inputSymbols.forEach((symbol, position) => {
    if (symbol !== tm.blankSymbol) tape.set(position, symbol);
  });

  return {
    tm,
    inputSymbols: [...inputSymbols],
    limits: {
      ...tmExecutionLimits,
      ...(typeof limits === 'number' ? { maxSteps: limits } : limits),
    },
    tape,
    headPosition: 0,
    currentStateId: startState.id,
    stepCount: 0,
    status: 'running',
    accepted: null,
    computationStatus: null,
    computedOutput: null,
    computationErrors: [],
    lastTransitionId: null,
    lastOperationIndex: null,
    limitReasons: [],
  };
}

export function stepTmExecution(session) {
  if (session.status !== 'running') return createSnapshot(session);

  const read = readTapeSymbol(session);
  const rule = findTapeRule(session.tm, session.currentStateId, read);

  if (!rule) {
    haltExecution(session);
    return {
      ...createSnapshot(session),
      read,
      reason: 'MISSING_TRANSITION',
    };
  }

  if (session.stepCount >= session.limits.maxSteps) {
    session.status = 'limit';
    session.accepted = false;
    session.computationStatus = 'unknown';
    session.limitReasons = ['step-limit'];
    return createSnapshot(session);
  }

  const fromStateId = session.currentStateId;
  const fromHeadPosition = session.headPosition;

  writeTapeSymbol(session, rule.operation.write);
  session.headPosition += rule.operation.move === 'L' ? -1 : 1;
  session.currentStateId = rule.transition.to;
  session.stepCount += 1;
  session.lastTransitionId = rule.transition.id;
  session.lastOperationIndex = rule.operationIndex;

  const nextRead = readTapeSymbol(session);
  const nextRule = findTapeRule(
    session.tm,
    session.currentStateId,
    nextRead,
  );
  if (!nextRule) {
    haltExecution(session);
  }

  return {
    ...createSnapshot(session),
    read,
    write: rule.operation.write,
    move: rule.operation.move,
    fromStateId,
    toStateId: rule.transition.to,
    fromHeadPosition,
    toHeadPosition: session.headPosition,
    transitionId: rule.transition.id,
    operationIndex: rule.operationIndex,
    operation: { ...rule.operation },
  };
}

export function executeTm(tm, inputSymbols, limits = {}) {
  const session = createTmExecution(tm, inputSymbols, limits);
  while (session.status === 'running') stepTmExecution(session);
  return createSnapshot(session);
}

export function getTmTapeSymbol(session, position) {
  return session.tape.get(position) ?? session.tm.blankSymbol;
}

export function getTmComputedOutput(session) {
  return session.computationStatus === 'computed'
    ? session.computedOutput
    : null;
}

export function analyzeTmComputation(session) {
  if (session.status !== 'completed' || !session.accepted) {
    return { status: 'undefined', output: null, errors: [] };
  }

  const positions = [...session.tape.keys()].sort((left, right) => left - right);
  if (positions.length === 0) {
    return { status: 'computed', output: '', errors: [] };
  }

  const firstPosition = positions[0];
  const lastPosition = positions.at(-1);
  const errors = [];
  if (session.headPosition !== firstPosition) {
    errors.push('HEAD_NOT_AT_OUTPUT_START');
  }
  if (lastPosition - firstPosition + 1 !== positions.length) {
    errors.push('NONCONTIGUOUS_OUTPUT');
  }

  const inputSymbols = new Set(session.tm.alphabet);
  const outputSymbols = [];
  for (let position = firstPosition; position <= lastPosition; position += 1) {
    const symbol = session.tape.get(position);
    if (symbol === undefined) continue;
    if (!inputSymbols.has(symbol)) errors.push('OUTPUT_SYMBOL_OUTSIDE_INPUT_ALPHABET');
    outputSymbols.push(symbol);
  }

  return errors.length > 0
    ? { status: 'invalid-output', output: null, errors: [...new Set(errors)] }
    : { status: 'computed', output: outputSymbols.join(''), errors: [] };
}

function findTapeRule(tm, stateId, read) {
  for (const transition of tm.transitions) {
    if (transition.from !== stateId) continue;
    const operationIndex = (transition.tapeOperations ?? [])
      .findIndex((operation) => operation.read === read);
    if (operationIndex >= 0) {
      return {
        transition,
        operationIndex,
        operation: transition.tapeOperations[operationIndex],
      };
    }
  }
  return null;
}

function readTapeSymbol(session) {
  return getTmTapeSymbol(session, session.headPosition);
}

function writeTapeSymbol(session, symbol) {
  if (symbol === session.tm.blankSymbol) {
    session.tape.delete(session.headPosition);
  } else {
    session.tape.set(session.headPosition, symbol);
  }
}

function isAcceptState(tm, stateId) {
  return tm.states.some(({ id, isAccept }) => id === stateId && isAccept);
}

function finalizeComputation(session) {
  const computation = analyzeTmComputation(session);
  session.computationStatus = computation.status;
  session.computedOutput = computation.output;
  session.computationErrors = computation.errors;
}

function haltExecution(session) {
  session.status = 'completed';
  session.accepted = isAcceptState(session.tm, session.currentStateId);
  if (session.accepted) {
    finalizeComputation(session);
  } else {
    session.computationStatus = 'undefined';
    session.computedOutput = null;
    session.computationErrors = [];
  }
}

function createSnapshot(session) {
  return {
    status: session.status,
    accepted: session.accepted,
    computationStatus: session.computationStatus,
    computedOutput: session.computedOutput,
    computationErrors: [...session.computationErrors],
    currentStateId: session.currentStateId,
    headPosition: session.headPosition,
    stepCount: session.stepCount,
    tape: new Map(session.tape),
    lastTransitionId: session.lastTransitionId,
    lastOperationIndex: session.lastOperationIndex,
    limitReasons: [...session.limitReasons],
  };
}
