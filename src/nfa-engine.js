export function createNfaExecution(nfa, inputSymbols) {
  const startState = nfa.states.find(({ isStart }) => isStart);
  if (!startState) throw new Error('Cannot execute an NFA without a start state.');

  return {
    nfa,
    inputSymbols: [...inputSymbols],
    currentStateIds: [startState.id],
    inputIndex: 0,
    status: 'running',
    accepted: null,
    lastTransitionIds: [],
  };
}

export function stepNfaExecution(session) {
  if (session.status !== 'running') return snapshot(session);
  if (session.inputIndex >= session.inputSymbols.length) {
    finish(session);
    return snapshot(session);
  }

  const symbol = session.inputSymbols[session.inputIndex];
  const activeStates = new Set(session.currentStateIds);
  const transitions = session.nfa.transitions.filter(
    (transition) =>
      activeStates.has(transition.from) &&
      (transition.symbols ?? []).includes(symbol),
  );
  const fromStateIds = [...session.currentStateIds];
  session.currentStateIds = [...new Set(transitions.map(({ to }) => to))];
  session.lastTransitionIds = transitions.map(({ id }) => id);
  session.inputIndex += 1;
  if (session.currentStateIds.length === 0 || session.inputIndex >= session.inputSymbols.length) finish(session);

  return {
    ...snapshot(session),
    symbol,
    fromStateIds,
    toStateIds: [...session.currentStateIds],
    transitionIds: [...session.lastTransitionIds],
  };
}

function finish(session) {
  const acceptIds = new Set(
    session.nfa.states.filter(({ isAccept }) => isAccept).map(({ id }) => id),
  );
  session.status = 'completed';
  session.accepted = session.currentStateIds.some((id) => acceptIds.has(id));
}

function snapshot(session) {
  return {
    status: session.status,
    accepted: session.accepted,
    currentStateIds: [...session.currentStateIds],
    inputIndex: session.inputIndex,
    lastTransitionIds: [...session.lastTransitionIds],
  };
}
