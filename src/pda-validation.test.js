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
});
