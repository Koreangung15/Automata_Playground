import test from 'node:test';
import assert from 'node:assert/strict';
import { epsilonSymbol, validateEnfa } from './enfa-validation.js';

test('allows epsilon and nondeterministic ENFA transitions', () => {
  const result = validateEnfa({
    alphabet: ['a'],
    states: [
      { id: 'q0', isStart: true },
      { id: 'q1', isStart: false },
    ],
    transitions: [
      { id: 'e0', from: 'q0', to: 'q1', symbols: [epsilonSymbol] },
      { id: 'e1', from: 'q0', to: 'q1', symbols: ['a'] },
    ],
  });
  assert.equal(result.valid, true);
});

test('rejects symbols outside the alphabet and epsilon', () => {
  const result = validateEnfa({
    alphabet: ['a'],
    states: [{ id: 'q0', isStart: true }],
    transitions: [{ id: 'e0', from: 'q0', to: 'q0', symbols: ['x'] }],
  });
  assert.deepEqual(result.errors.map(({ code }) => code), ['SYMBOL_OUTSIDE_ALPHABET']);
});

test('identifies the disconnected ENFA endpoint', () => {
  const result = validateEnfa({
    alphabet: ['a'],
    states: [{ id: 'q0', isStart: true }],
    transitions: [{ id: 'e0', from: 'q0', to: null, symbols: ['a'] }],
  });
  assert.deepEqual(result.errors[0].endpoints, ['to']);
});
