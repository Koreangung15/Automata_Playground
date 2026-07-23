import test from 'node:test';
import assert from 'node:assert/strict';
import { createNfaExecution, stepNfaExecution } from './nfa-engine.js';

const nfa = {
  states: [
    { id: 'q0', isStart: true, isAccept: false },
    { id: 'q1', isStart: false, isAccept: true },
    { id: 'q2', isStart: false, isAccept: false },
  ],
  transitions: [
    { id: 'e0', from: 'q0', to: 'q1', symbols: ['a'] },
    { id: 'e1', from: 'q0', to: 'q2', symbols: ['a'] },
  ],
};

test('activates every reachable NFA state for a symbol', () => {
  const result = stepNfaExecution(createNfaExecution(nfa, ['a']));
  assert.deepEqual(result.toStateIds, ['q1', 'q2']);
  assert.deepEqual(result.transitionIds, ['e0', 'e1']);
  assert.equal(result.accepted, true);
});

test('rejects when the active state set becomes empty', () => {
  const result = stepNfaExecution(createNfaExecution(nfa, ['b']));
  assert.deepEqual(result.currentStateIds, []);
  assert.equal(result.accepted, false);
});

test('accepts empty input when the start state is accepting', () => {
  const accepting = structuredClone(nfa);
  accepting.states[0].isAccept = true;
  const result = stepNfaExecution(createNfaExecution(accepting, []));
  assert.equal(result.accepted, true);
});

test('terminates early when no NFA state remains active', () => {
  const session = createNfaExecution(nfa, ['1', '1']);
  const result = stepNfaExecution(session);
  assert.equal(result.status, 'completed');
  assert.equal(result.accepted, false);
  assert.equal(result.inputIndex, 1);
});
