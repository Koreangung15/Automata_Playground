import test from 'node:test';
import assert from 'node:assert/strict';
import {
  collectValidationHighlights,
  createValidationHighlights,
  hasOperationError,
  hasOperationFieldError,
  hasOperationWarning,
  hasMissingTransitionError,
  hasTransitionEndpointError,
  hasTransitionFieldError,
  hasTransitionSymbolHighlight,
  resetValidationHighlights,
} from './validation-highlights.js';

test('collects precise validation error and warning locations', () => {
  const highlights = createValidationHighlights();
  collectValidationHighlights(
    highlights,
    [
      {
        code: 'INVALID_START_STATE_COUNT',
        count: 2,
        field: 'startState',
      },
      {
        code: 'MISSING_TRANSITION',
        stateId: 'q0',
        symbol: '0',
      },
      {
        code: 'NONDETERMINISTIC_TRANSITION',
        stateId: 'q0',
        symbol: '1',
        transitionIds: ['e0', 'e1'],
      },
      {
        transitionId: 'e2',
        operationIndex: 1,
        operationField: 'push',
      },
      {
        transitionId: 'e3',
        endpoints: ['to'],
      },
      {
        transitionId: 'tm-empty',
        transitionField: 'tapeOperations',
      },
      {
        inputSymbol: 'a',
        tapeSymbol: '□',
      },
      {
        transitionId: 'tm-new',
        operationIndex: 1,
        operationField: 'read',
        conflictingTransitionId: 'tm-existing',
        conflictingOperationIndex: 0,
        conflictingOperationField: 'read',
      },
    ],
    [{ transitionId: 'e4', operationIndex: 2 }],
    [
      { id: 'q0', isStart: true },
      { id: 'q1', isStart: true },
    ],
  );

  assert.deepEqual([...highlights.stateIds], ['q0', 'q1']);
  assert.equal(highlights.fieldNames.has('startState'), false);
  assert.equal(hasMissingTransitionError(highlights, 'q0', '0'), true);
  assert.equal(hasTransitionSymbolHighlight(highlights, 'e1', '1'), true);
  assert.equal(hasOperationError(highlights, 'e2', 1), true);
  assert.equal(hasOperationFieldError(highlights, 'e2', 1, 'push'), true);
  assert.equal(hasTransitionEndpointError(highlights, 'e3', 'to'), true);
  assert.equal(
    hasTransitionFieldError(highlights, 'tm-empty', 'tapeOperations'),
    true,
  );
  assert.equal(highlights.inputSymbols.has('a'), true);
  assert.equal(highlights.tapeSymbols.has('□'), true);
  assert.equal(hasOperationWarning(highlights, 'e4', 2), true);
  assert.equal(hasOperationError(highlights, 'tm-new', 1), true);
  assert.equal(hasOperationFieldError(highlights, 'tm-new', 1, 'read'), true);
  assert.equal(hasOperationError(highlights, 'tm-existing', 0), true);
  assert.equal(
    hasOperationFieldError(highlights, 'tm-existing', 0, 'read'),
    true,
  );

  resetValidationHighlights(highlights);
  assert.equal(highlights.stateIds.size, 0);
  assert.equal(hasOperationWarning(highlights, 'e4', 2), false);
});

test('marks the start-state control when no start state exists', () => {
  const highlights = createValidationHighlights();
  collectValidationHighlights(
    highlights,
    [{
      code: 'INVALID_START_STATE_COUNT',
      count: 0,
      field: 'startState',
    }],
    [],
    [],
  );
  assert.equal(highlights.fieldNames.has('startState'), true);
});
