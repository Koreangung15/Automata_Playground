import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeTmComputation,
  createTmExecution,
  executeTm,
  getTmComputedOutput,
  getTmTapeSymbol,
  stepTmExecution,
} from './tm-engine.js';

const bitFlipper = {
  alphabet: ['0', '1'],
  tapeAlphabet: ['0', '1', '□'],
  blankSymbol: '□',
  states: [
    { id: 'q0', isStart: true, isAccept: false },
    { id: 'return', isStart: false, isAccept: false },
    { id: 'accept', isStart: false, isAccept: true },
  ],
  transitions: [
    {
      id: 'scan',
      from: 'q0',
      to: 'q0',
      tapeOperations: [
        { read: '0', write: '1', move: 'R' },
        { read: '1', write: '0', move: 'R' },
      ],
    },
    {
      id: 'finish',
      from: 'q0',
      to: 'return',
      tapeOperations: [
        { read: '□', write: '□', move: 'L' },
      ],
    },
    {
      id: 'rewind',
      from: 'return',
      to: 'return',
      tapeOperations: [
        { read: '0', write: '0', move: 'L' },
        { read: '1', write: '1', move: 'L' },
      ],
    },
    {
      id: 'accept',
      from: 'return',
      to: 'accept',
      tapeOperations: [
        { read: '□', write: '□', move: 'R' },
      ],
    },
  ],
};

test('reads, writes, and moves one transition per step', () => {
  const session = createTmExecution(bitFlipper, [...'01']);
  const first = stepTmExecution(session);

  assert.equal(first.read, '0');
  assert.equal(first.write, '1');
  assert.equal(first.move, 'R');
  assert.equal(first.transitionId, 'scan');
  assert.equal(first.operationIndex, 0);
  assert.equal(first.fromHeadPosition, 0);
  assert.equal(first.toHeadPosition, 1);
  assert.equal(first.stepCount, 1);
  assert.equal(getTmTapeSymbol(session, 0), '1');
});

test('selects the matching operation inside a transition', () => {
  const session = createTmExecution(bitFlipper, ['1']);
  const result = stepTmExecution(session);

  assert.equal(result.operationIndex, 1);
  assert.deepEqual(result.operation, { read: '1', write: '0', move: 'R' });
  assert.equal(getTmTapeSymbol(session, 0), '0');
});

test('supports negative tape positions and blank cells', () => {
  const tm = structuredClone(bitFlipper);
  tm.transitions = [{
    id: 'left',
    from: 'q0',
    to: 'q0',
    tapeOperations: [
      { read: '0', write: '□', move: 'L' },
      { read: '□', write: '1', move: 'R' },
    ],
  }];
  const session = createTmExecution(tm, ['0']);

  stepTmExecution(session);
  assert.equal(session.headPosition, -1);
  assert.equal(getTmTapeSymbol(session, 0), '□');
  assert.equal(getTmTapeSymbol(session, -1), '□');

  stepTmExecution(session);
  assert.equal(session.headPosition, 0);
  assert.equal(getTmTapeSymbol(session, -1), '1');
});

test('accepts immediately after entering an accept state', () => {
  const result = executeTm(bitFlipper, [...'01']);

  assert.equal(result.status, 'completed');
  assert.equal(result.accepted, true);
  assert.equal(result.computationStatus, 'computed');
  assert.equal(result.currentStateId, 'accept');
  assert.equal(result.stepCount, 6);
  assert.equal(result.headPosition, 0);
  assert.deepEqual([...result.tape.entries()], [[0, '1'], [1, '0']]);
  assert.equal(result.computedOutput, '10');
});

test('accepts an initial accept state without taking a transition', () => {
  const tm = structuredClone(bitFlipper);
  tm.states[0].isAccept = true;
  tm.transitions = [];
  const session = createTmExecution(tm, []);
  const result = stepTmExecution(session);

  assert.equal(result.status, 'completed');
  assert.equal(result.accepted, true);
  assert.equal(result.computationStatus, 'computed');
  assert.equal(result.stepCount, 0);
  assert.equal(result.lastTransitionId, null);
  assert.equal(result.computedOutput, '');
});

test('continues from an accept state while a matching operation exists', () => {
  const tm = structuredClone(bitFlipper);
  tm.states[0].isAccept = true;
  const session = createTmExecution(tm, []);
  const result = stepTmExecution(session);

  assert.equal(result.transitionId, 'finish');
  assert.equal(result.fromStateId, 'q0');
  assert.equal(result.toStateId, 'return');
  assert.equal(result.status, 'running');
  assert.equal(result.accepted, null);
});

test('rejects when no transition is defined in a non-accept state', () => {
  const tm = structuredClone(bitFlipper);
  tm.transitions = [];
  const session = createTmExecution(tm, []);
  const result = stepTmExecution(session);

  assert.equal(result.status, 'completed');
  assert.equal(result.accepted, false);
  assert.equal(result.computationStatus, 'undefined');
  assert.equal(result.reason, 'MISSING_TRANSITION');
  assert.equal(result.read, '□');
  assert.equal(getTmComputedOutput(session), null);
});

test('rejects a computed output when the head is not at its first symbol', () => {
  const session = {
    status: 'completed',
    accepted: true,
    headPosition: 1,
    tape: new Map([[0, '1'], [1, '0']]),
    tm: bitFlipper,
  };

  assert.deepEqual(analyzeTmComputation(session), {
    status: 'invalid-output',
    output: null,
    errors: ['HEAD_NOT_AT_OUTPUT_START'],
  });
});

test('rejects noncontiguous output and tape-only work symbols', () => {
  const session = {
    status: 'completed',
    accepted: true,
    headPosition: 0,
    tape: new Map([[0, '1'], [2, 'X']]),
    tm: {
      ...bitFlipper,
      tapeAlphabet: [...bitFlipper.tapeAlphabet, 'X'],
    },
  };

  assert.deepEqual(analyzeTmComputation(session), {
    status: 'invalid-output',
    output: null,
    errors: [
      'NONCONTIGUOUS_OUTPUT',
      'OUTPUT_SYMBOL_OUTSIDE_INPUT_ALPHABET',
    ],
  });
});

test('returns an unknown result when the step limit is reached', () => {
  const looping = {
    ...structuredClone(bitFlipper),
    transitions: [{
      id: 'loop',
      from: 'q0',
      to: 'q0',
      tapeOperations: [
        { read: '□', write: '□', move: 'R' },
      ],
    }],
  };
  const result = executeTm(looping, [], { maxSteps: 3 });

  assert.equal(result.status, 'limit');
  assert.equal(result.accepted, false);
  assert.equal(result.computationStatus, 'unknown');
  assert.equal(result.stepCount, 3);
  assert.deepEqual(result.limitReasons, ['step-limit']);
});

test('copies input and tape snapshots without sharing mutable state', () => {
  const input = ['0'];
  const session = createTmExecution(bitFlipper, input);
  input[0] = '1';

  const result = stepTmExecution(session);
  result.tape.set(0, '0');

  assert.deepEqual(session.inputSymbols, ['0']);
  assert.equal(getTmTapeSymbol(session, 0), '1');
});

test('throws when no start state exists', () => {
  const tm = structuredClone(bitFlipper);
  tm.states.forEach((state) => { state.isStart = false; });

  assert.throws(
    () => createTmExecution(tm, []),
    /Cannot execute a TM without a start state/,
  );
});
