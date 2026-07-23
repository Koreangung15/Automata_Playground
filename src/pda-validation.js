export const pdaEpsilon = 'ε';

export function validatePda({ states = [], transitions = [], alphabet = [], stackAlphabet = [], initialStackSymbol = '' }) {
  const errors = [];
  const warnings = [];
  const stateIds = new Set(states.map(({ id }) => id));
  const inputSymbols = new Set(alphabet);
  const stackSymbols = new Set(stackAlphabet);
  const starts = states.filter(({ isStart }) => isStart);

  if (starts.length !== 1) errors.push({ code: 'start-count', message: `PDA must have exactly one start state (found ${starts.length}).` });
  if (!initialStackSymbol || !stackSymbols.has(initialStackSymbol)) {
    errors.push({ code: 'initial-stack', message: 'PDA initial stack symbol must belong to the stack alphabet.' });
  }

  transitions.forEach((transition) => {
    if (!transition.from || !transition.to || !stateIds.has(transition.from) || !stateIds.has(transition.to)) {
      errors.push({ code: 'connection', transitionId: transition.id, message: `Transition ${transition.id} must connect two existing states.` });
    }
    const operations = transition.stackOperations ?? [];
    if (operations.length === 0) errors.push({ code: 'operation', transitionId: transition.id, message: `Transition ${transition.id} must have at least one stack operation.` });
    operations.forEach(({ input, pop, push }) => {
      if (input !== pdaEpsilon && !inputSymbols.has(input)) errors.push({ code: 'input-symbol', transitionId: transition.id, message: `Transition ${transition.id} uses an invalid input symbol "${input}".` });
      if (!stackSymbols.has(pop)) errors.push({ code: 'pop-symbol', transitionId: transition.id, message: `Transition ${transition.id} pops an invalid stack symbol "${pop}".` });
      if ([...push].some((symbol) => !stackSymbols.has(symbol))) errors.push({ code: 'push-symbol', transitionId: transition.id, message: `Transition ${transition.id} pushes a symbol outside the stack alphabet.` });
    });
  });
  warnings.push(...findGrowingEpsilonCycleWarnings(states, transitions));
  return { valid: errors.length === 0, errors, warnings };
}

function findGrowingEpsilonCycleWarnings(states, transitions) {
  const epsilonEdges = transitions.flatMap((transition) =>
    (transition.stackOperations ?? [])
      .filter(({ input }) => input === pdaEpsilon)
      .map((operation) => ({ transition, operation })));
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
    .map(({ transition }) => ({
      code: 'growing-epsilon-cycle',
      transitionId: transition.id,
      message: `Transition ${transition.id} is part of an ε-cycle that may grow the stack without consuming input.`,
    }));
}
