export function createValidationHighlights() {
  return {
    stateIds: new Set(),
    transitionIds: new Set(),
    transitionSymbols: new Set(),
    inputIndices: new Set(),
    fieldNames: new Set(),
    inputSymbols: new Set(),
    tapeSymbols: new Set(),
    operationKeys: new Set(),
    operationFieldKeys: new Set(),
    transitionFieldKeys: new Set(),
    warningOperationKeys: new Set(),
    transitionEndpointKeys: new Set(),
    missingTransitionKeys: new Set(),
    suspended: false,
  };
}

export function collectValidationHighlights(highlights, errors, warnings, states) {
  resetValidationHighlights(highlights);

  errors.forEach((error) => {
    if (error.stateId) highlights.stateIds.add(error.stateId);
    if (error.inputSymbol) highlights.inputSymbols.add(error.inputSymbol);
    if (error.tapeSymbol) highlights.tapeSymbols.add(error.tapeSymbol);
    if (error.field && !(error.field === 'startState' && error.count > 0)) {
      highlights.fieldNames.add(error.field);
    }
    if (error.transitionId && Number.isInteger(error.operationIndex)) {
      highlights.operationKeys.add(
        getOperationKey(error.transitionId, error.operationIndex),
      );
      if (error.operationField) {
        highlights.operationFieldKeys.add(
          getOperationFieldKey(
            error.transitionId,
            error.operationIndex,
            error.operationField,
          ),
        );
      }
    } else if (!error.symbol && error.transitionId) {
      highlights.transitionIds.add(error.transitionId);
    }
    if (error.transitionId && error.transitionField) {
      highlights.transitionFieldKeys.add(
        getTransitionFieldKey(error.transitionId, error.transitionField),
      );
    }
    if (error.conflictingTransitionId &&
        Number.isInteger(error.conflictingOperationIndex)) {
      highlights.operationKeys.add(getOperationKey(
        error.conflictingTransitionId,
        error.conflictingOperationIndex,
      ));
      if (error.conflictingOperationField) {
        highlights.operationFieldKeys.add(getOperationFieldKey(
          error.conflictingTransitionId,
          error.conflictingOperationIndex,
          error.conflictingOperationField,
        ));
      }
    }
    if (!error.symbol) {
      error.transitionIds?.forEach((id) => highlights.transitionIds.add(id));
    }
    if (error.symbol) {
      if (error.transitionId) {
        highlights.transitionSymbols.add(
          getTransitionSymbolKey(error.transitionId, error.symbol),
        );
      }
      error.transitionIds?.forEach((id) => {
        highlights.transitionSymbols.add(getTransitionSymbolKey(id, error.symbol));
      });
    }
    error.endpoints?.forEach((endpoint) => {
      highlights.transitionEndpointKeys.add(
        getTransitionEndpointKey(error.transitionId, endpoint),
      );
    });
    if (error.code === 'MISSING_TRANSITION' && error.stateId && error.symbol) {
      highlights.missingTransitionKeys.add(
        getMissingTransitionKey(error.stateId, error.symbol),
      );
    }
    if (Number.isInteger(error.index)) highlights.inputIndices.add(error.index);

    if (error.code === 'INVALID_START_STATE_COUNT' && error.count > 1) {
      states
        .filter((automataState) => automataState.isStart)
        .forEach((automataState) => highlights.stateIds.add(automataState.id));
    }
  });

  warnings.forEach((warning) => {
    if (warning.transitionId && Number.isInteger(warning.operationIndex)) {
      highlights.warningOperationKeys.add(
        getOperationKey(warning.transitionId, warning.operationIndex),
      );
    }
  });
}

export function resetValidationHighlights(highlights) {
  highlights.suspended = false;
  highlights.stateIds.clear();
  highlights.transitionIds.clear();
  highlights.transitionSymbols.clear();
  highlights.inputIndices.clear();
  highlights.fieldNames.clear();
  highlights.inputSymbols.clear();
  highlights.tapeSymbols.clear();
  highlights.operationKeys.clear();
  highlights.operationFieldKeys.clear();
  highlights.transitionFieldKeys.clear();
  highlights.warningOperationKeys.clear();
  highlights.transitionEndpointKeys.clear();
  highlights.missingTransitionKeys.clear();
}

export function hasTransitionSymbolHighlight(highlights, transitionId, symbol) {
  return highlights.transitionSymbols.has(
    getTransitionSymbolKey(transitionId, symbol),
  );
}

export function hasOperationError(highlights, transitionId, operationIndex) {
  return highlights.operationKeys.has(
    getOperationKey(transitionId, operationIndex),
  );
}

export function hasOperationWarning(highlights, transitionId, operationIndex) {
  return highlights.warningOperationKeys.has(
    getOperationKey(transitionId, operationIndex),
  );
}

export function hasOperationFieldError(
  highlights,
  transitionId,
  operationIndex,
  field,
) {
  return highlights.operationFieldKeys.has(
    getOperationFieldKey(transitionId, operationIndex, field),
  );
}

export function hasTransitionFieldError(
  highlights,
  transitionId,
  field,
) {
  return highlights.transitionFieldKeys.has(
    getTransitionFieldKey(transitionId, field),
  );
}

export function hasTransitionEndpointError(highlights, transitionId, endpoint) {
  return highlights.transitionEndpointKeys.has(
    getTransitionEndpointKey(transitionId, endpoint),
  );
}

export function hasMissingTransitionError(highlights, stateId, symbol) {
  return highlights.missingTransitionKeys.has(
    getMissingTransitionKey(stateId, symbol),
  );
}

export function isValidationHighlightVisible(highlights) {
  return !highlights.suspended;
}

export function getOperationKey(transitionId, operationIndex) {
  return `${transitionId}\u0000${operationIndex}`;
}

function getOperationFieldKey(transitionId, operationIndex, field) {
  return `${getOperationKey(transitionId, operationIndex)}\u0000${field}`;
}

function getTransitionFieldKey(transitionId, field) {
  return `${transitionId}\u0000${field}`;
}

function getTransitionEndpointKey(transitionId, endpoint) {
  return `${transitionId}\u0000${endpoint}`;
}

function getTransitionSymbolKey(transitionId, symbol) {
  return `${transitionId}\u0000${symbol}`;
}

function getMissingTransitionKey(stateId, symbol) {
  return `${stateId}\u0000${symbol}`;
}
