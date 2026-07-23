import test from 'node:test';
import assert from 'node:assert/strict';
import { createPdaExecution, executePda, stepPdaExecution } from './pda-engine.js';

const pda = {
  initialStackSymbol: 'Z',
  states: [{ id: 'q0', isStart: true }, { id: 'q1' }, { id: 'q2', isAccept: true }],
  transitions: [
    { id: 'e0', from: 'q0', to: 'q0', stackOperations: [{ input: 'a', pop: 'Z', push: 'ZA' }, { input: 'a', pop: 'A', push: 'AA' }] },
    { id: 'e1', from: 'q0', to: 'q1', stackOperations: [{ input: 'b', pop: 'A', push: '' }] },
    { id: 'e2', from: 'q1', to: 'q1', stackOperations: [{ input: 'b', pop: 'A', push: '' }] },
    { id: 'e3', from: 'q1', to: 'q2', stackOperations: [{ input: 'ε', pop: 'Z', push: 'Z' }] },
  ],
};

test('executes a PDA using nondeterministic configurations', () => {
  assert.equal(executePda(pda, [...'aaabbb']).accepted, true);
  assert.equal(executePda(pda, [...'aab']).accepted, false);
});

test('exposes one PDA transition depth per execution step', () => {
  const session = createPdaExecution(pda, [...'ab']);
  const first = stepPdaExecution(session);
  assert.equal(first.moves.length, 1);
  assert.deepEqual(first.configurations[0], { stateId: 'q0', inputIndex: 1, stack: ['Z', 'A'], epsilonSteps: 0 });
  assert.deepEqual(first.moves[0].operation, { input: 'a', pop: 'Z', push: 'ZA' });
  assert.equal(first.moves[0].operationIndex, 0);
  const second = stepPdaExecution(session);
  assert.equal(second.moves[0].transitionId, 'e1');
  const third = stepPdaExecution(session);
  assert.equal(third.moves[0].operation.input, 'ε');
  assert.equal(third.accepted, true);
});

test('reports an unknown result when a growing epsilon branch reaches a limit', () => {
  const growing = {
    initialStackSymbol: 'Z',
    states: [{ id: 'q0', isStart: true, isAccept: false }],
    transitions: [{ id: 'grow', from: 'q0', to: 'q0', stackOperations: [{ input: 'ε', pop: 'Z', push: 'ZZ' }] }],
  };
  const result = executePda(growing, [], { maxStackDepth: 3 });
  assert.equal(result.status, 'limit');
  assert.equal(result.accepted, false);
  assert.deepEqual(result.limitReasons, ['stack-depth-limit']);
});
