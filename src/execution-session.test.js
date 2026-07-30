import test from 'node:test';
import assert from 'node:assert/strict';
import {
  captureExecutionSession,
  restoreExecutionSession,
} from './execution-session.js';

test('captures and restores PDA execution state without sharing nested arrays', () => {
  const session = {
    currentStateIds: ['q0'],
    inputIndex: 1,
    status: 'running',
    accepted: false,
    lastTransitionIds: ['e0'],
    configurations: [{ stateId: 'q0', inputIndex: 1, stack: ['Z', 'A'] }],
    visitedConfigurationKeys: ['key-0'],
    exploredConfigurations: 2,
    expansion: {
      sources: [{ stateId: 'q0', inputIndex: 1, stack: ['Z'] }],
      sourceIndex: 1,
      nextConfigurations: [{ stateId: 'q1', inputIndex: 2, stack: ['Z'] }],
    },
    prunedBranches: 0,
    limitReasons: [],
  };
  const snapshot = captureExecutionSession(session);

  session.configurations[0].stack.push('B');
  session.currentStateIds = ['changed'];
  restoreExecutionSession(session, snapshot);

  assert.deepEqual(session.currentStateIds, ['q0']);
  assert.deepEqual(session.configurations[0].stack, ['Z', 'A']);
  assert.notStrictEqual(session.configurations, snapshot.configurations);
  assert.notStrictEqual(session.configurations[0].stack, snapshot.configurations[0].stack);
});

test('captures and restores TM tape, head, and operation state', () => {
  const session = {
    currentStateId: 'q0',
    status: 'running',
    accepted: null,
    computationStatus: null,
    computedOutput: null,
    computationErrors: [],
    lastTransitionId: 'e0',
    lastOperationIndex: 1,
    headPosition: -1,
    stepCount: 3,
    tape: new Map([[-1, '1'], [0, '0']]),
    limitReasons: [],
  };
  const snapshot = captureExecutionSession(session);

  session.currentStateId = 'q1';
  session.lastOperationIndex = 0;
  session.headPosition = 4;
  session.stepCount = 10;
  session.computedOutput = 'changed';
  session.computationStatus = 'computed';
  session.computationErrors = ['changed'];
  session.tape.set(-1, '0');
  session.tape.set(4, '1');
  restoreExecutionSession(session, snapshot);

  assert.equal(session.currentStateId, 'q0');
  assert.equal(session.lastOperationIndex, 1);
  assert.equal(session.headPosition, -1);
  assert.equal(session.stepCount, 3);
  assert.equal(session.computedOutput, null);
  assert.equal(session.computationStatus, null);
  assert.deepEqual(session.computationErrors, []);
  assert.deepEqual([...session.tape.entries()], [[-1, '1'], [0, '0']]);
  assert.notStrictEqual(session.tape, snapshot.tape);
});
