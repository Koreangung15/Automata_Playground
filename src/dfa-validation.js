/**
 * Validate a DFA definition without depending on editor or DOM state.
 *
 * A valid DFA has exactly one start state and exactly one transition for
 * every (state, alphabet symbol) pair. Transitions must also be fully
 * connected and may only use symbols from the alphabet.
 */
export function validateDfa({ states = [], transitions = [], alphabet = [] }) {
  const errors = [];
  const stateIds = new Set(states.map((state) => state.id));
  const alphabetSet = new Set(alphabet);
  const startStates = states.filter((state) => state.isStart);

  if (startStates.length !== 1) {
    errors.push({
      code: 'INVALID_START_STATE_COUNT',
      message: `DFA must have exactly one start state (found ${startStates.length}).`,
      count: startStates.length,
      field: 'startState',
    });
  }

  const destinationsByStateAndSymbol = new Map();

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

    const symbols = transition.symbols ?? [];
    if (symbols.length === 0) {
      errors.push({
        code: 'EMPTY_TRANSITION_SYMBOLS',
        message: `Transition ${transition.id} must have at least one symbol.`,
        transitionId: transition.id,
      });
    }

    new Set(symbols).forEach((symbol) => {
      if (!alphabetSet.has(symbol)) {
        errors.push({
          code: 'SYMBOL_OUTSIDE_ALPHABET',
          message: `Transition ${transition.id} uses "${symbol}", which is not in the alphabet.`,
          transitionId: transition.id,
          symbol,
        });
        return;
      }

      const key = `${transition.from}\u0000${symbol}`;
      const destinations = destinationsByStateAndSymbol.get(key) ?? [];
      destinations.push({ transitionId: transition.id, to: transition.to });
      destinationsByStateAndSymbol.set(key, destinations);
    });
  });

  states.forEach((state) => {
    alphabet.forEach((symbol) => {
      const key = `${state.id}\u0000${symbol}`;
      const destinations = destinationsByStateAndSymbol.get(key) ?? [];

      if (destinations.length === 0) {
        errors.push({
          code: 'MISSING_TRANSITION',
          message: `State ${state.label ?? state.id} has no transition for "${symbol}".`,
          stateId: state.id,
          symbol,
        });
      } else if (destinations.length > 1) {
        errors.push({
          code: 'NONDETERMINISTIC_TRANSITION',
          message: `State ${state.label ?? state.id} has multiple transitions for "${symbol}".`,
          stateId: state.id,
          symbol,
          transitionIds: destinations.map(({ transitionId }) => transitionId),
        });
      }
    });
  });

  return { valid: errors.length === 0, errors };
}

export function validateDfaInput(input, alphabet = []) {
  const symbols = Array.from(String(input ?? ''));
  const alphabetSet = new Set(alphabet);
  const errors = [];

  symbols.forEach((symbol, index) => {
    if (!alphabetSet.has(symbol)) {
      errors.push({
        code: 'INPUT_SYMBOL_OUTSIDE_ALPHABET',
        message: `Input symbol "${symbol}" at position ${index + 1} is not in the alphabet.`,
        symbol,
        index,
      });
    }
  });

  return { valid: errors.length === 0, errors, symbols };
}
