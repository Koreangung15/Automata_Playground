export const epsilonSymbol = 'ε';

export function validateEnfa({ states = [], transitions = [], alphabet = [] }) {
  const errors = [];
  const stateIds = new Set(states.map(({ id }) => id));
  const allowedSymbols = new Set([...alphabet, epsilonSymbol]);
  const startStates = states.filter(({ isStart }) => isStart);

  if (startStates.length !== 1) {
    errors.push({
      code: 'INVALID_START_STATE_COUNT',
      message: `ENFA must have exactly one start state (found ${startStates.length}).`,
      count: startStates.length,
      field: 'startState',
    });
  }

  transitions.forEach((transition) => {
    if (!transition.from || !transition.to) {
      errors.push({
        code: 'DISCONNECTED_TRANSITION',
        message: `Transition ${transition.id} must be connected at both ends.`,
        transitionId: transition.id,
        endpoints: [
          !transition.from ? 'from' : null,
          !transition.to ? 'to' : null,
        ].filter(Boolean),
      });
      return;
    }
    if (!stateIds.has(transition.from) || !stateIds.has(transition.to)) {
      errors.push({
        code: 'UNKNOWN_TRANSITION_STATE',
        message: `Transition ${transition.id} references a state that does not exist.`,
        transitionId: transition.id,
        endpoints: [
          !stateIds.has(transition.from) ? 'from' : null,
          !stateIds.has(transition.to) ? 'to' : null,
        ].filter(Boolean),
      });
      return;
    }
    if ((transition.symbols ?? []).length === 0) {
      errors.push({
        code: 'EMPTY_TRANSITION_SYMBOLS',
        message: `Transition ${transition.id} must have at least one symbol.`,
        transitionId: transition.id,
      });
    }
    new Set(transition.symbols ?? []).forEach((symbol) => {
      if (!allowedSymbols.has(symbol)) {
        errors.push({
          code: 'SYMBOL_OUTSIDE_ALPHABET',
          message: `Transition ${transition.id} uses "${symbol}", which is not in the alphabet or ε.`,
          transitionId: transition.id,
          symbol,
        });
      }
    });
  });

  return { valid: errors.length === 0, errors };
}
