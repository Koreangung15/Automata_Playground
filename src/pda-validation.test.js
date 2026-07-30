import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePda } from './pda-validation.js';

test('allows nondeterministic PDA operations', () => {
  const result = validatePda({
    alphabet: ['a'], stackAlphabet: ['Z'], initialStackSymbol: 'Z',
    states: [{ id: 'q0', isStart: true }],
    transitions: [{ id: 'e0', from: 'q0', to: 'q0', stackOperations: [
      { input: 'a', pop: 'Z', push: 'Z' }, { input: 'a', pop: 'Z', push: '' },
    ] }],
  });
  assert.equal(result.valid, true);
});

test('warns about an epsilon cycle that can grow the stack', () => {
  const result = validatePda({
    alphabet: [], stackAlphabet: ['Z'], initialStackSymbol: 'Z',
    states: [{ id: 'q0', isStart: true }],
    transitions: [{ id: 'grow', from: 'q0', to: 'q0', stackOperations: [
      { input: 'ε', pop: 'Z', push: 'ZZ' },
    ] }],
  });
  assert.equal(result.valid, true);
  assert.equal(result.warnings[0].code, 'growing-epsilon-cycle');
  assert.equal(result.warnings[0].transitionId, 'grow');
  assert.equal(result.warnings[0].operationIndex, 0);
});

test('reports precise PDA validation locations', () => {
  const result = validatePda({
    alphabet: ['a'],
    stackAlphabet: ['Z'],
    initialStackSymbol: 'X',
    states: [
      { id: 'q0', isStart: true },
      { id: 'q1', isStart: true },
    ],
    transitions: [{
      id: 'e0',
      from: 'q0',
      to: null,
      stackOperations: [
        { input: 'x', pop: 'X', push: 'ZX' },
      ],
    }],
  });

  const byCode = new Map(result.errors.map((error) => [error.code, error]));
  assert.deepEqual(byCode.get('INVALID_START_STATE_COUNT'), {
    code: 'INVALID_START_STATE_COUNT',
    message: 'PDA must have exactly one start state (found 2).',
    count: 2,
    field: 'startState',
  });
  assert.equal(byCode.get('initial-stack').field, 'initialStackSymbol');
  assert.deepEqual(byCode.get('connection').endpoints, ['to']);
  assert.deepEqual(
    [
      byCode.get('input-symbol'),
      byCode.get('pop-symbol'),
      byCode.get('push-symbol'),
    ].map(({ operationIndex, operationField }) => ({ operationIndex, operationField })),
    [
      { operationIndex: 0, operationField: 'input' },
      { operationIndex: 0, operationField: 'pop' },
      { operationIndex: 0, operationField: 'push' },
    ],
  );
});
