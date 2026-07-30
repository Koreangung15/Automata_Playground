import test from 'node:test';
import assert from 'node:assert/strict';
import {
  copyPresentationFrame,
  createInitialPresentation,
  createStepPresentationFrames,
  formatExecutionStartLog,
  formatPdaLimitReasons,
  formatTmConfiguration,
  formatTmConfigurationTex,
  getTmComputationPresentation,
} from './execution-presentation.js';

const getStateLabel = (id) => ({ q0: 'q_0', q1: 'q_1' })[id] ?? id;

test('creates ENFA closure presentation frames', () => {
  const session = {
    currentStateIds: ['q0', 'q1'],
    initialStateId: 'q0',
    initialClosureTransitionIds: ['e0'],
  };
  const presentation = createInitialPresentation('ENFA', session, getStateLabel);

  assert.deepEqual(presentation.stateFrameIds, ['q0']);
  assert.equal(presentation.frames[0].phase, 'transition');
  assert.equal(presentation.frames[0].kind, 'epsilon');
  assert.equal(
    presentation.frames[1].logMessage,
    'ε-closure | q_0 -> {q_0, q_1}',
  );
});

test('creates PDA move frames and start logs from the execution session', () => {
  const session = {
    inputSymbols: ['a'],
    configurations: [{
      stateId: 'q0',
      inputIndex: 0,
      stack: ['Z'],
    }],
  };
  assert.equal(
    formatExecutionStartLog('PDA', session, ['q0'], getStateLabel),
    'Start: (q_0, a, Z)',
  );

  const frames = createStepPresentationFrames({
    type: 'PDA',
    symbolIndex: 0,
    session,
    getStateLabel,
    result: {
      moves: [{
        operation: { input: 'a', pop: 'Z', push: 'ZA' },
        from: { stateId: 'q0', inputIndex: 0, stack: ['Z'] },
        to: { stateId: 'q1', inputIndex: 1, stack: ['Z', 'A'] },
      }],
      fromStateIds: ['q0'],
      toStateIds: ['q1'],
      transitionIds: ['e0'],
      configurations: [{
        stateId: 'q1',
        inputIndex: 1,
        stack: ['Z', 'A'],
      }],
      status: 'running',
    },
  });

  assert.deepEqual(frames[0].symbolIndex, [0]);
  assert.match(frames[1].logMessage, /\(q_0, a, Z\) -> \(q_1, ε, ZA\)/);
  const copied = copyPresentationFrame(frames[1]);
  copied.configurations[0].stack.push('B');
  assert.deepEqual(frames[1].configurations[0].stack, ['Z', 'A']);
});

test('formats PDA exploration limit reasons', () => {
  assert.equal(
    formatPdaLimitReasons(['configuration-limit', 'stack-depth-limit']),
    'maximum configurations, maximum stack depth',
  );
});

test('creates TM transition frames and read-write-move logs', () => {
  const session = {
    inputSymbols: ['0'],
    currentStateId: 'q1',
    headPosition: 1,
  };
  assert.equal(
    formatExecutionStartLog('TM', {
      ...session,
      currentStateId: 'q0',
      headPosition: 0,
    }, ['q0'], getStateLabel),
    'Start: q_0 | head 0 | tape "0"',
  );

  const frames = createStepPresentationFrames({
    type: 'TM',
    session,
    getStateLabel,
    result: {
      status: 'running',
      transitionId: 'e0',
      operationIndex: 0,
      read: '0',
      write: '1',
      move: 'R',
      fromStateId: 'q0',
      toStateId: 'q1',
      fromHeadPosition: 0,
      toHeadPosition: 1,
      headPosition: 1,
      stepCount: 1,
    },
  });

  assert.deepEqual(frames[0], {
    phase: 'transition',
    stateIds: ['q0'],
    transitionIds: ['e0'],
    symbolIndex: null,
    kind: 'tape',
  });
  assert.equal(
    frames[1].logMessage,
    'Step 1: read "0", write "1", move R | q_0 -> q_1 | head 0 -> 1',
  );
});

test('formats TM halt without a matching operation', () => {
  const frames = createStepPresentationFrames({
    type: 'TM',
    session: { currentStateId: 'q0' },
    getStateLabel,
    result: {
      status: 'completed',
      accepted: false,
      currentStateId: 'q0',
      read: '□',
      reason: 'MISSING_TRANSITION',
    },
  });

  assert.equal(frames.length, 1);
  assert.equal(frames[0].finalize, true);
  assert.equal(frames[0].logMessage, 'Halt: no operation for q_0 reading "□".');
});

test('formats a TM instantaneous configuration as u q v', () => {
  const tm = { blankSymbol: '□' };
  assert.equal(
    formatTmConfiguration({
      tm,
      currentStateId: 'q0',
      headPosition: 0,
      tape: new Map([[0, '1'], [1, '0'], [2, '1']]),
    }, getStateLabel),
    'q_0101',
  );
  assert.equal(
    formatTmConfiguration({
      tm,
      currentStateId: 'q1',
      headPosition: 2,
      tape: new Map([[0, '1'], [1, '0'], [2, '1']]),
    }, getStateLabel),
    '10q_11',
  );
  assert.equal(
    formatTmConfiguration({
      tm,
      currentStateId: 'q0',
      headPosition: 0,
      tape: new Map(),
    }, getStateLabel),
    'q_0□',
  );
  assert.equal(
    formatTmConfigurationTex({
      tm,
      currentStateId: 'q1',
      headPosition: 2,
      tape: new Map([[0, '1'], [1, '0'], [2, '1']]),
    }, getStateLabel),
    '\\( \\mathtt{1}\\mathtt{0}\\;q_{1}\\;\\mathtt{1} \\)',
  );
});

test('maps TM computation states to consistent result copy', () => {
  assert.deepEqual(
    getTmComputationPresentation({
      computationStatus: 'computed',
      computedOutput: '101',
    }),
    {
      badgeStatus: 'accepted',
      badgeText: 'Accepted & Computable',
      logMessage: 'Accepted & computable. Output: 101.',
      helpMessage: 'Accepted and computed output 101.',
      helpType: 'success',
    },
  );
  assert.equal(
    getTmComputationPresentation({
      computationStatus: 'invalid-output',
      computationErrors: ['HEAD_NOT_AT_OUTPUT_START'],
    }).badgeText,
    'Accepted & Non-computable',
  );
  assert.equal(
    getTmComputationPresentation({
      computationStatus: 'undefined',
    }).badgeText,
    'Rejected',
  );
});
