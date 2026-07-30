import test from 'node:test';
import assert from 'node:assert/strict';
import { validateDfa, validateDfaInput } from './dfa-validation.js';

const completeDfa = {
  alphabet: ['0', '1'],
  states: [
    { id: 'q0', label: 'q_0', isStart: true },
    { id: 'q1', label: 'q_1', isStart: false },
  ],
  transitions: [
    { id: 'e0', from: 'q0', to: 'q0', symbols: ['0'] },
    { id: 'e1', from: 'q0', to: 'q1', symbols: ['1'] },
    { id: 'e2', from: 'q1', to: 'q0', symbols: ['0', '1'] },
  ],
};

test('accepts a complete deterministic DFA', () => {
  assert.deepEqual(validateDfa(completeDfa), { valid: true, errors: [] });
});

test('requires exactly one start state', () => {
  const dfa = structuredClone(completeDfa);
  dfa.states.forEach((state) => { state.isStart = false; });

  assert.ok(validateDfa(dfa).errors.some((error) =>
    error.code === 'INVALID_START_STATE_COUNT'));
});

test('rejects missing and nondeterministic transitions', () => {
  const dfa = structuredClone(completeDfa);
  dfa.transitions = dfa.transitions.filter(({ id }) => id !== 'e0');
  dfa.transitions.push({ id: 'e3', from: 'q0', to: 'q0', symbols: ['1'] });

  const codes = validateDfa(dfa).errors.map(({ code }) => code);
  assert.ok(codes.includes('MISSING_TRANSITION'));
  assert.ok(codes.includes('NONDETERMINISTIC_TRANSITION'));
});

test('rejects disconnected transitions and symbols outside the alphabet', () => {
  const dfa = structuredClone(completeDfa);
  dfa.transitions.push({ id: 'e3', from: null, to: null, symbols: ['0'] });
  dfa.transitions[0].symbols.push('x');

  const codes = validateDfa(dfa).errors.map(({ code }) => code);
  assert.ok(codes.includes('DISCONNECTED_TRANSITION'));
  assert.ok(codes.includes('SYMBOL_OUTSIDE_ALPHABET'));
  assert.deepEqual(
    validateDfa(dfa).errors.find(({ code }) => code === 'DISCONNECTED_TRANSITION').endpoints,
    ['from', 'to'],
  );
});

test('validates input symbols and accepts the empty string', () => {
  assert.equal(validateDfaInput('1010', ['0', '1']).valid, true);
  assert.equal(validateDfaInput('', ['0', '1']).valid, true);

  const result = validateDfaInput('10x', ['0', '1']);
  assert.equal(result.valid, false);
  assert.equal(result.errors[0].index, 2);
  assert.equal(result.errors[0].symbol, 'x');
});
