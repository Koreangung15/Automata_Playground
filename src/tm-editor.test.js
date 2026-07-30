import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getTmTapeSymbolRemovalImpact,
  removeTmTapeSymbol,
} from './tm-editor.js';

test('reports all references affected by removing a TM tape symbol', () => {
  const state = {
    alphabet: ['0'],
    tapeAlphabet: ['0', 'X', '□'],
    blankSymbol: '□',
    transitions: [{
      id: 'e0',
      tapeOperations: [
        { read: '0', write: 'X', move: 'R' },
        { read: 'X', write: '0', move: 'L' },
      ],
    }],
  };

  assert.deepEqual(getTmTapeSymbolRemovalImpact(state, 'X'), {
    removesInputSymbol: false,
    replacesBlankSymbol: false,
    tapeOperations: [
      {
        transitionId: 'e0',
        operationIndex: 0,
        operation: { read: '0', write: 'X', move: 'R' },
      },
      {
        transitionId: 'e0',
        operationIndex: 1,
        operation: { read: 'X', write: '0', move: 'L' },
      },
    ],
  });
});

test('removes dependent TM operations and preserves transitions', () => {
  const state = {
    alphabet: ['0', '1'],
    tapeAlphabet: ['0', '1', '□'],
    blankSymbol: '□',
    transitions: [{
      id: 'e0',
      tapeOperations: [
        { read: '0', write: '1', move: 'R' },
        { read: '1', write: '1', move: 'L' },
      ],
    }],
  };

  const result = removeTmTapeSymbol(state, '1');

  assert.deepEqual(state.alphabet, ['0']);
  assert.deepEqual(state.tapeAlphabet, ['0', '□']);
  assert.deepEqual(state.transitions, [{ id: 'e0', tapeOperations: [] }]);
  assert.equal(result.removedOperations, 2);
});

test('clears the blank designation when removing the blank symbol', () => {
  const state = {
    alphabet: ['0'],
    tapeAlphabet: ['0', '□', 'B'],
    blankSymbol: '□',
    transitions: [],
  };

  removeTmTapeSymbol(state, '□');

  assert.deepEqual(state.tapeAlphabet, ['0', 'B']);
  assert.equal(state.blankSymbol, '');
});
