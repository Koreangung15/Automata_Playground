/**
 * Validate a deterministic single-tape Turing machine definition.
 *
 * The machine follows M = (Q, Σ, Γ, δ, q0, B, F), where Σ is a subset of Γ,
 * B belongs to Γ but not Σ, and:
 *
 *   δ: Q × Γ ⇀ Q × Γ × { L, R }
 *
 * The transition function is partial and deterministic, so every
 * (state, tape symbol) pair has zero or one operation.
 */
export function validateTm({
  states = [],
  transitions = [],
  alphabet = [],
  tapeAlphabet = [],
  blankSymbol = '',
}) {
  const errors = [];
  const stateIds = new Set(states.map(({ id }) => id));
  const inputSymbols = new Set(alphabet);
  const tapeSymbols = new Set(tapeAlphabet);
  const startStates = states.filter(({ isStart }) => isStart);
  const operationByStateAndRead = new Map();

  if (startStates.length !== 1) {
    errors.push({
      code: 'INVALID_START_STATE_COUNT',
      message: `TM must have exactly one start state (found ${startStates.length}).`,
      count: startStates.length,
      field: 'startState',
    });
  }

  alphabet.forEach((symbol) => {
    if (!tapeSymbols.has(symbol)) {
      errors.push({
        code: 'INPUT_SYMBOL_OUTSIDE_TAPE_ALPHABET',
        message: `Input symbol "${symbol}" must belong to the tape alphabet.`,
        symbol,
        inputSymbol: symbol,
        field: 'tapeAlphabet',
      });
    }
  });

  if (!blankSymbol) {
    errors.push({
      code: 'MISSING_BLANK_SYMBOL',
      message: 'TM must designate a blank symbol.',
      field: 'blankSymbol',
    });
  } else if (!tapeSymbols.has(blankSymbol)) {
    errors.push({
      code: 'INVALID_BLANK_SYMBOL',
      message: 'TM blank symbol must belong to the tape alphabet.',
      symbol: blankSymbol,
      tapeSymbol: blankSymbol,
      field: 'blankSymbol',
    });
  } else if (inputSymbols.has(blankSymbol)) {
    errors.push({
      code: 'BLANK_SYMBOL_IN_INPUT_ALPHABET',
      message: 'TM blank symbol must not belong to the input alphabet.',
      symbol: blankSymbol,
      inputSymbol: blankSymbol,
      tapeSymbol: blankSymbol,
      field: 'blankSymbol',
    });
  }

  transitions.forEach((transition) => {
    validateTransitionEndpoints(transition, stateIds, errors);

    const operations = transition.tapeOperations ?? [];
    if (operations.length === 0) {
      errors.push({
        code: 'EMPTY_TAPE_OPERATIONS',
        message: `Transition ${transition.id} must have at least one tape operation.`,
        transitionId: transition.id,
        transitionField: 'tapeOperations',
      });
    }

    operations.forEach((operation, operationIndex) => {
      const { read, write, move } = operation;

      if (!tapeSymbols.has(read)) {
        errors.push({
          code: 'READ_SYMBOL_OUTSIDE_TAPE_ALPHABET',
          message: `Transition ${transition.id} reads "${read}", which is not in the tape alphabet.`,
          transitionId: transition.id,
          operationIndex,
          operationField: 'read',
          symbol: read,
        });
      }

      if (!tapeSymbols.has(write)) {
        errors.push({
          code: 'WRITE_SYMBOL_OUTSIDE_TAPE_ALPHABET',
          message: `Transition ${transition.id} writes "${write}", which is not in the tape alphabet.`,
          transitionId: transition.id,
          operationIndex,
          operationField: 'write',
          symbol: write,
        });
      }

      if (move !== 'L' && move !== 'R') {
        errors.push({
          code: 'INVALID_HEAD_MOVEMENT',
          message: `Transition ${transition.id} must move the head either L or R.`,
          transitionId: transition.id,
          operationIndex,
          operationField: 'move',
          move,
        });
      }

      if (!stateIds.has(transition.from) || !tapeSymbols.has(read)) return;

      const key = `${transition.from}\u0000${read}`;
      const previous = operationByStateAndRead.get(key);
      if (previous) {
        errors.push({
          code: 'NONDETERMINISTIC_TAPE_OPERATION',
          message: `State ${getStateLabel(states, transition.from)} has multiple operations for "${read}".`,
          stateId: transition.from,
          symbol: read,
          transitionId: transition.id,
          operationIndex,
          operationField: 'read',
          conflictingTransitionId: previous.transitionId,
          conflictingOperationIndex: previous.operationIndex,
          conflictingOperationField: 'read',
        });
      } else {
        operationByStateAndRead.set(key, {
          transitionId: transition.id,
          operationIndex,
        });
      }
    });
  });

  return { valid: errors.length === 0, errors };
}

export function validateTmInput(input, alphabet = []) {
  const symbols = Array.from(String(input ?? ''));
  const inputSymbols = new Set(alphabet);
  const errors = [];

  symbols.forEach((symbol, index) => {
    if (!inputSymbols.has(symbol)) {
      errors.push({
        code: 'INPUT_SYMBOL_OUTSIDE_ALPHABET',
        message: `Input symbol "${symbol}" at position ${index + 1} is not in the input alphabet.`,
        symbol,
        index,
      });
    }
  });

  return { valid: errors.length === 0, errors, symbols };
}

function validateTransitionEndpoints(transition, stateIds, errors) {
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
  }
}

function getStateLabel(states, stateId) {
  const state = states.find(({ id }) => id === stateId);
  return state?.label ?? stateId;
}
