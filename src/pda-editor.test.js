import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getPdaStackAlphabetSymbolRemovalImpact,
  removePdaStackAlphabetSymbol,
} from './pda-editor.js';

test('removes affected PDA stack operations when a stack symbol is removed', () => {
  const editorState = {
    stackAlphabet: ['Z', 'A', 'B'],
    initialStackSymbol: 'Z',
    transitions: [
      {
        id: 'edge-0',
        stackOperations: [
          { input: 'a', pop: 'Z', push: 'ZA' },
          { input: 'b', pop: 'A', push: '' },
          { input: 'ε', pop: 'Z', push: 'B' },
        ],
      },
      {
        id: 'edge-1',
        stackOperations: [
          { input: 'b', pop: 'B', push: '' },
        ],
      },
    ],
  };

  const impact = getPdaStackAlphabetSymbolRemovalImpact(editorState, 'A');
  const result = removePdaStackAlphabetSymbol(editorState, 'A');

  assert.equal(impact.length, 2);
  assert.equal(result.removedOperations, 2);
  assert.deepEqual(result.affectedOperations, impact);
  assert.deepEqual(editorState.stackAlphabet, ['Z', 'B']);
  assert.equal(editorState.initialStackSymbol, 'Z');
  assert.equal(editorState.transitions.length, 2);
  assert.deepEqual(editorState.transitions[0].stackOperations, [
    { input: 'ε', pop: 'Z', push: 'B' },
  ]);
  assert.deepEqual(editorState.transitions[1].stackOperations, [
    { input: 'b', pop: 'B', push: '' },
  ]);
});

test('keeps transitions with empty operation lists after stack symbol removal', () => {
  const editorState = {
    stackAlphabet: ['Z', 'A'],
    initialStackSymbol: 'A',
    transitions: [
      {
        id: 'edge-0',
        from: 'node-0',
        to: 'node-1',
        stackOperations: [
          { input: 'a', pop: 'A', push: '' },
        ],
      },
    ],
  };

  const result = removePdaStackAlphabetSymbol(editorState, 'A');

  assert.equal(result.removedOperations, 1);
  assert.deepEqual(editorState.stackAlphabet, ['Z']);
  assert.equal(editorState.initialStackSymbol, 'Z');
  assert.equal(editorState.transitions.length, 1);
  assert.deepEqual(editorState.transitions[0].stackOperations, []);
});
