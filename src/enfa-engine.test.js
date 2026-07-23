import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEnfaExecution,
  getEpsilonClosure,
  stepEnfaExecution,
} from './enfa-engine.js';

const enfa = {
  states: [
    { id: 'q0', isStart: true, isAccept: false },
    { id: 'q1', isStart: false, isAccept: false },
    { id: 'q2', isStart: false, isAccept: true },
  ],
  transitions: [
    { id: 'e0', from: 'q0', to: 'q1', symbols: ['ε'] },
    { id: 'e1', from: 'q1', to: 'q2', symbols: ['a'] },
    { id: 'e2', from: 'q2', to: 'q0', symbols: ['ε'] },
  ],
};

test('computes a cycle-safe epsilon closure', () => {
  const closure = getEpsilonClosure(enfa, ['q2']);
  assert.deepEqual(new Set(closure.stateIds), new Set(['q0', 'q1', 'q2']));
  assert.deepEqual(new Set(closure.transitionIds), new Set(['e0', 'e2']));
});

test('applies epsilon closure before and after consuming a symbol', () => {
  const session = createEnfaExecution(enfa, ['a']);
  assert.deepEqual(new Set(session.currentStateIds), new Set(['q0', 'q1']));
  const result = stepEnfaExecution(session);
  assert.deepEqual(new Set(result.currentStateIds), new Set(['q0', 'q1', 'q2']));
  assert.equal(result.accepted, true);
  assert.deepEqual(result.moveStateIds, ['q2']);
  assert.deepEqual(result.symbolTransitionIds, ['e1']);
  assert.deepEqual(new Set(result.epsilonTransitionIds), new Set(['e0', 'e2']));
});

test('accepts empty input through epsilon transitions', () => {
  const emptyInputEnfa = structuredClone(enfa);
  emptyInputEnfa.states[1].isAccept = true;
  const result = stepEnfaExecution(createEnfaExecution(emptyInputEnfa, []));
  assert.equal(result.accepted, true);
});

test('terminates early when no ENFA state remains active', () => {
  const machine = { ...enfa, transitions: [] };
  const session = createEnfaExecution(machine, ['a', 'a']);
  const result = stepEnfaExecution(session);
  assert.equal(result.status, 'completed');
  assert.equal(result.accepted, false);
  assert.equal(result.inputIndex, 1);
});
