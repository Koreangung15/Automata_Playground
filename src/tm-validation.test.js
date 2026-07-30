import test from 'node:test';
import assert from 'node:assert/strict';
import { validateTm, validateTmInput } from './tm-validation.js';

const validTm = {
  alphabet: ['0', '1'],
  tapeAlphabet: ['0', '1', '□'],
  blankSymbol: '□',
  states: [
    { id: 'q0', label: 'q_0', isStart: true, isAccept: false },
    { id: 'q1', label: 'q_1', isStart: false, isAccept: true },
  ],
  transitions: [
    {
      id: 'e0',
      from: 'q0',
      to: 'q0',
      tapeOperations: [
        { read: '0', write: '1', move: 'R' },
        { read: '1', write: '0', move: 'L' },
      ],
    },
    {
      id: 'e1',
      from: 'q0',
      to: 'q1',
      tapeOperations: [
        { read: '□', write: '□', move: 'R' },
      ],
    },
  ],
};

test('accepts a deterministic single-tape TM with L and R movements', () => {
  assert.deepEqual(validateTm(validTm), { valid: true, errors: [] });
});

test('requires the input alphabet to be contained in the tape alphabet', () => {
  const tm = structuredClone(validTm);
  tm.tapeAlphabet = ['0', '□'];

  const result = validateTm(tm);
  const error = result.errors.find(({ code }) =>
    code === 'INPUT_SYMBOL_OUTSIDE_TAPE_ALPHABET');

  assert.equal(error.symbol, '1');
  assert.equal(error.inputSymbol, '1');
  assert.equal(error.field, 'tapeAlphabet');
});

test('requires a blank symbol in the tape alphabet but outside the input alphabet', () => {
  const noBlank = structuredClone(validTm);
  noBlank.blankSymbol = '';
  assert.ok(validateTm(noBlank).errors.some(({ code }) =>
    code === 'MISSING_BLANK_SYMBOL'));

  const missingBlank = structuredClone(validTm);
  missingBlank.blankSymbol = 'B';
  assert.ok(validateTm(missingBlank).errors.some(({ code }) =>
    code === 'INVALID_BLANK_SYMBOL'));

  const inputBlank = structuredClone(validTm);
  inputBlank.alphabet.push('□');
  const inputBlankError = validateTm(inputBlank).errors.find(({ code }) =>
    code === 'BLANK_SYMBOL_IN_INPUT_ALPHABET');
  assert.equal(inputBlankError.inputSymbol, '□');
  assert.equal(inputBlankError.tapeSymbol, '□');
});

test('reports precise tape operation validation locations', () => {
  const tm = structuredClone(validTm);
  tm.transitions[0].tapeOperations[0] = {
    read: 'x',
    write: 'y',
    move: 'S',
  };

  const result = validateTm(tm);
  const byCode = new Map(result.errors.map((error) => [error.code, error]));

  assert.deepEqual(
    [
      byCode.get('READ_SYMBOL_OUTSIDE_TAPE_ALPHABET'),
      byCode.get('WRITE_SYMBOL_OUTSIDE_TAPE_ALPHABET'),
      byCode.get('INVALID_HEAD_MOVEMENT'),
    ].map(({ operationIndex, operationField }) => ({
      operationIndex,
      operationField,
    })),
    [
      { operationIndex: 0, operationField: 'read' },
      { operationIndex: 0, operationField: 'write' },
      { operationIndex: 0, operationField: 'move' },
    ],
  );
});

test('rejects multiple operations for the same state and read symbol', () => {
  const tm = structuredClone(validTm);
  tm.transitions.push({
    id: 'e3',
    from: 'q0',
    to: 'q1',
    tapeOperations: [{ read: '0', write: '0', move: 'R' }],
  });

  const error = validateTm(tm).errors.find(({ code }) =>
    code === 'NONDETERMINISTIC_TAPE_OPERATION');

  assert.equal(error.stateId, 'q0');
  assert.equal(error.symbol, '0');
  assert.equal(error.transitionId, 'e3');
  assert.equal(error.operationIndex, 0);
  assert.equal(error.conflictingTransitionId, 'e0');
  assert.equal(error.conflictingOperationIndex, 0);
});

test('allows a partial transition function', () => {
  const tm = structuredClone(validTm);
  tm.transitions = [];

  assert.equal(validateTm(tm).valid, true);
});

test('allows outgoing operations from accept states', () => {
  const tm = structuredClone(validTm);
  tm.transitions.push({
    id: 'accept-loop',
    from: 'q1',
    to: 'q1',
    tapeOperations: [{ read: '□', write: '□', move: 'R' }],
  });

  assert.equal(validateTm(tm).valid, true);
});

test('rejects disconnected transitions and empty tape operation lists', () => {
  const tm = structuredClone(validTm);
  tm.transitions.push({
    id: 'e3',
    from: null,
    to: null,
    tapeOperations: [],
  });

  const result = validateTm(tm);
  assert.deepEqual(
    result.errors.find(({ code }) => code === 'DISCONNECTED_TRANSITION').endpoints,
    ['from', 'to'],
  );
  const emptyOperationsError = result.errors.find(({ code }) =>
    code === 'EMPTY_TAPE_OPERATIONS');
  assert.equal(emptyOperationsError.transitionField, 'tapeOperations');
});

test('validates input against the input alphabet and accepts the empty string', () => {
  assert.equal(validateTmInput('1010', ['0', '1']).valid, true);
  assert.equal(validateTmInput('', ['0', '1']).valid, true);

  const result = validateTmInput('10□', ['0', '1']);
  assert.equal(result.valid, false);
  assert.equal(result.errors[0].symbol, '□');
  assert.equal(result.errors[0].index, 2);
});
