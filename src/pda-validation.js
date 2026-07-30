export const pdaEpsilon = 'ε';

export function validatePda({ states = [], transitions = [], alphabet = [], stackAlphabet = [], initialStackSymbol = '' }) {
  const errors = [];
  const warnings = [];
  const stateIds = new Set(states.map(({ id }) => id));
  const inputSymbols = new Set(alphabet);
  const stackSymbols = new Set(stackAlphabet);
  const starts = states.filter(({ isStart }) => isStart);

  if (starts.length !== 1) errors.push({
    code: 'INVALID_START_STATE_COUNT',
    message: `PDA must have exactly one start state (found ${starts.length}).`,
    count: starts.length,
    field: 'startState',
  });
  if (!initialStackSymbol || !stackSymbols.has(initialStackSymbol)) {
    errors.push({
      code: 'initial-stack',
      field: 'initialStackSymbol',
      message: 'PDA initial stack symbol must belong to the stack alphabet.',
    });
  }

  transitions.forEach((transition) => {
    const invalidEndpoints = [
      !transition.from || !stateIds.has(transition.from) ? 'from' : null,
      !transition.to || !stateIds.has(transition.to) ? 'to' : null,
    ].filter(Boolean);
    if (invalidEndpoints.length > 0) {
      errors.push({
        code: 'connection',
        transitionId: transition.id,
        endpoints: invalidEndpoints,
        message: `Transition ${transition.id} must connect two existing states.`,
      });
    }
    const operations = transition.stackOperations ?? [];
    if (operations.length === 0) errors.push({ code: 'operation', transitionId: transition.id, message: `Transition ${transition.id} must have at least one stack operation.` });
    operations.forEach(({ input, pop, push }, operationIndex) => {
      if (input !== pdaEpsilon && !inputSymbols.has(input)) errors.push({
        code: 'input-symbol',
        transitionId: transition.id,
        operationIndex,
        operationField: 'input',
        message: `Transition ${transition.id} uses an invalid input symbol "${input}".`,
      });
      if (!stackSymbols.has(pop)) errors.push({
        code: 'pop-symbol',
        transitionId: transition.id,
        operationIndex,
        operationField: 'pop',
        message: `Transition ${transition.id} pops an invalid stack symbol "${pop}".`,
      });
      if ([...push].some((symbol) => !stackSymbols.has(symbol))) errors.push({
        code: 'push-symbol',
        transitionId: transition.id,
        operationIndex,
        operationField: 'push',
        message: `Transition ${transition.id} pushes a symbol outside the stack alphabet.`,
      });
    });
  });
  warnings.push(...findGrowingEpsilonCycleWarnings(states, transitions));
  return { valid: errors.length === 0, errors, warnings };
}

function findGrowingEpsilonCycleWarnings(states, transitions) {
  const epsilonEdges = transitions.flatMap((transition) =>
    (transition.stackOperations ?? [])
      .map((operation, operationIndex) => ({ transition, operation, operationIndex }))
      .filter(({ operation }) => operation.input === pdaEpsilon));
  const adjacency = new Map(states.map(({ id }) => [id, []]));
  epsilonEdges.forEach(({ transition }) => adjacency.get(transition.from)?.push(transition.to));
  const canReach = (from, target) => {
    const pending = [from];
    const visited = new Set();
    while (pending.length > 0) {
      const current = pending.pop();
      if (current === target) return true;
      if (visited.has(current)) continue;
      visited.add(current);
      pending.push(...(adjacency.get(current) ?? []));
    }
    return false;
  };
  return epsilonEdges
    .filter(({ transition, operation }) => operation.push.length > 1 && canReach(transition.to, transition.from))
    .map(({ transition, operationIndex }) => ({
      code: 'growing-epsilon-cycle',
      transitionId: transition.id,
      operationIndex,
      message: `Transition ${transition.id} is part of an ε-cycle that may grow the stack without consuming input.`,
    }));
}
