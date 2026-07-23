import { epsilonSymbol } from './enfa-validation.js';

export function getEpsilonClosure(enfa, initialStateIds) {
  const stateIds = new Set(initialStateIds);
  const transitionIds = [];
  const pending = [...initialStateIds];

  while (pending.length > 0) {
    const stateId = pending.pop();
    enfa.transitions.forEach((transition) => {
      if (transition.from !== stateId || !(transition.symbols ?? []).includes(epsilonSymbol)) return;
      transitionIds.push(transition.id);
      if (!stateIds.has(transition.to)) {
        stateIds.add(transition.to);
        pending.push(transition.to);
      }
    });
  }

  return {
    stateIds: [...stateIds],
    transitionIds: [...new Set(transitionIds)],
  };
}

export function createEnfaExecution(enfa, inputSymbols) {
  const startState = enfa.states.find(({ isStart }) => isStart);
  if (!startState) throw new Error('Cannot execute an ENFA without a start state.');
  const closure = getEpsilonClosure(enfa, [startState.id]);

  return {
    enfa,
    inputSymbols: [...inputSymbols],
    currentStateIds: closure.stateIds,
    inputIndex: 0,
    status: 'running',
    accepted: null,
    lastTransitionIds: closure.transitionIds,
    initialStateId: startState.id,
    initialClosureTransitionIds: [...closure.transitionIds],
  };
}

export function stepEnfaExecution(session) {
  if (session.status !== 'running') return snapshot(session);
  if (session.inputIndex >= session.inputSymbols.length) {
    finish(session);
    return snapshot(session);
  }

  const symbol = session.inputSymbols[session.inputIndex];
  const activeStates = new Set(session.currentStateIds);
  const symbolTransitions = session.enfa.transitions.filter(
    (transition) =>
      activeStates.has(transition.from) &&
      (transition.symbols ?? []).includes(symbol),
  );
  const fromStateIds = [...session.currentStateIds];
  const moveStateIds = [...new Set(symbolTransitions.map(({ to }) => to))];
  const closure = getEpsilonClosure(
    session.enfa,
    moveStateIds,
  );
  session.currentStateIds = closure.stateIds;
  session.lastTransitionIds = [
    ...new Set([...symbolTransitions.map(({ id }) => id), ...closure.transitionIds]),
  ];
  session.inputIndex += 1;
  if (session.currentStateIds.length === 0 || session.inputIndex >= session.inputSymbols.length) finish(session);

  return {
    ...snapshot(session),
    symbol,
    fromStateIds,
    toStateIds: [...session.currentStateIds],
    transitionIds: [...session.lastTransitionIds],
    moveStateIds,
    symbolTransitionIds: symbolTransitions.map(({ id }) => id),
    epsilonTransitionIds: [...closure.transitionIds],
  };
}

function finish(session) {
  const acceptIds = new Set(
    session.enfa.states.filter(({ isAccept }) => isAccept).map(({ id }) => id),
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
