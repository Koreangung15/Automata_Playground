export function createDfaExecution(dfa, inputSymbols) {
  const startState = dfa.states.find((state) => state.isStart);
  if (!startState) {
    throw new Error('Cannot execute a DFA without a start state.');
  }

  return {
    dfa,
    inputSymbols: [...inputSymbols],
    currentStateId: startState.id,
    inputIndex: 0,
    status: 'running',
    accepted: null,
    lastTransitionId: null,
  };
}

export function stepDfaExecution(session) {
  if (session.status !== 'running') return createSnapshot(session);

  if (session.inputIndex >= session.inputSymbols.length) {
    finishExecution(session);
    return createSnapshot(session);
  }

  const symbol = session.inputSymbols[session.inputIndex];
  const transition = session.dfa.transitions.find(
    (candidate) =>
      candidate.from === session.currentStateId &&
      (candidate.symbols ?? []).includes(symbol),
  );

  if (!transition) {
    session.status = 'error';
    session.accepted = false;
    return { ...createSnapshot(session), symbol, reason: 'MISSING_TRANSITION' };
  }

  const fromStateId = session.currentStateId;
  session.currentStateId = transition.to;
  session.lastTransitionId = transition.id;
  session.inputIndex += 1;

  if (session.inputIndex >= session.inputSymbols.length) {
    finishExecution(session);
  }

  return {
    ...createSnapshot(session),
    symbol,
    fromStateId,
    toStateId: transition.to,
    transitionId: transition.id,
  };
}

function finishExecution(session) {
  const currentState = session.dfa.states.find(
    (state) => state.id === session.currentStateId,
  );
  session.status = 'completed';
  session.accepted = Boolean(currentState?.isAccept);
}

function createSnapshot(session) {
  return {
    status: session.status,
    accepted: session.accepted,
    currentStateId: session.currentStateId,
    inputIndex: session.inputIndex,
    lastTransitionId: session.lastTransitionId,
  };
}
