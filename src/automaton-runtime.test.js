import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createAutomatonExecution,
  stepAutomatonExecution,
  supportsAutomatonRuntime,
  validateAutomaton,
} from './automaton-runtime.js';

const dfa = {
  alphabet: ['0'],
  states: [{ id: 'q0', isStart: true, isAccept: true }],
  transitions: [{ id: 'e0', from: 'q0', to: 'q0', symbols: ['0'] }],
};

const tm = {
  alphabet: ['0'],
  tapeAlphabet: ['0', '□'],
  blankSymbol: '□',
  states: [
    { id: 'q0', isStart: true, isAccept: false },
    { id: 'accept', isStart: false, isAccept: true },
  ],
  transitions: [{
    id: 'e0',
    from: 'q0',
    to: 'accept',
    symbols: [],
    tapeOperations: [{ read: '0', write: '0', move: 'R' }],
  }],
};

test('dispatches validation and execution through the selected runtime', () => {
  assert.equal(supportsAutomatonRuntime('DFA'), true);
  assert.equal(supportsAutomatonRuntime('TM'), true);
  assert.equal(validateAutomaton('DFA', dfa).valid, true);

  const session = createAutomatonExecution('DFA', dfa, ['0']);
  const result = stepAutomatonExecution('DFA', session);
  assert.equal(result.status, 'completed');
  assert.equal(result.accepted, true);
});

test('dispatches TM validation and execution through the runtime registry', () => {
  assert.equal(validateAutomaton('TM', tm).valid, true);

  const session = createAutomatonExecution('TM', tm, ['0']);
  const result = stepAutomatonExecution('TM', session);

  assert.equal(result.status, 'completed');
  assert.equal(result.accepted, true);
  assert.equal(result.transitionId, 'e0');
  assert.equal(result.operationIndex, 0);
  assert.equal(result.headPosition, 1);
});

test('rejects an unavailable automaton runtime', () => {
  assert.throws(
    () => validateAutomaton('UNKNOWN', {}),
    /runtime is not available/,
  );
});
