import test from 'node:test';
import assert from 'node:assert/strict';
import { validateNfa } from './nfa-validation.js';

test('allows missing and multiple transitions for an NFA symbol', () => {
  const result = validateNfa({
    alphabet: ['a'],
    states: [
      { id: 'q0', isStart: true },
      { id: 'q1', isStart: false },
      { id: 'q2', isStart: false },
    ],
    transitions: [
      { id: 'e0', from: 'q0', to: 'q1', symbols: ['a'] },
      { id: 'e1', from: 'q0', to: 'q2', symbols: ['a'] },
    ],
  });
  assert.equal(result.valid, true);
});

test('rejects disconnected and alphabet-invalid NFA transitions', () => {
  const result = validateNfa({
    alphabet: ['a'],
    states: [{ id: 'q0', isStart: true }],
    transitions: [
      { id: 'e0', from: null, to: null, symbols: ['a'] },
      { id: 'e1', from: 'q0', to: 'q0', symbols: ['x'] },
    ],
  });
  assert.deepEqual(
    result.errors.map(({ code }) => code),
    ['DISCONNECTED_TRANSITION', 'SYMBOL_OUTSIDE_ALPHABET'],
  );
  assert.deepEqual(result.errors[0].endpoints, ['from', 'to']);
});
