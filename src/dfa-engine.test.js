import test from 'node:test';
import assert from 'node:assert/strict';
import { createDfaExecution, stepDfaExecution } from './dfa-engine.js';

const dfa = {
  states: [
    { id: 'q0', isStart: true, isAccept: true },
    { id: 'q1', isStart: false, isAccept: false },
  ],
  transitions: [
    { id: 'e0', from: 'q0', to: 'q0', symbols: ['0'] },
    { id: 'e1', from: 'q0', to: 'q1', symbols: ['1'] },
    { id: 'e2', from: 'q1', to: 'q1', symbols: ['0'] },
    { id: 'e3', from: 'q1', to: 'q0', symbols: ['1'] },
  ],
};

test('steps through transitions and accepts in an accept state', () => {
  const session = createDfaExecution(dfa, ['1', '1']);
  const first = stepDfaExecution(session);
  const second = stepDfaExecution(session);

  assert.equal(first.transitionId, 'e1');
  assert.equal(first.status, 'running');
  assert.equal(second.transitionId, 'e3');
  assert.equal(second.status, 'completed');
  assert.equal(second.accepted, true);
});

test('rejects when input ends in a non-accept state', () => {
  const session = createDfaExecution(dfa, ['1']);
  const result = stepDfaExecution(session);

  assert.equal(result.status, 'completed');
  assert.equal(result.accepted, false);
});

test('handles empty input without consuming a transition', () => {
  const session = createDfaExecution(dfa, []);
  const result = stepDfaExecution(session);

  assert.equal(result.status, 'completed');
  assert.equal(result.accepted, true);
  assert.equal(result.inputIndex, 0);
});
