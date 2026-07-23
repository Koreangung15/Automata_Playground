import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAlphabetSymbolRemovalImpact,
  removeAlphabetSymbolFromEditorState,
} from './alphabet-editor.js';

test('removes input symbols from non-PDA transitions after confirmation', () => {
  const editorState = {
    selectedType: 'DFA',
    alphabet: ['0', '1'],
    transitions: [
      { id: 'edge-0', symbols: ['0', '1'] },
      { id: 'edge-1', symbols: ['1'] },
    ],
  };

  const impact = getAlphabetSymbolRemovalImpact(editorState, '1');
  const result = removeAlphabetSymbolFromEditorState(editorState, '1');

  assert.deepEqual(impact.transitionSymbols, [
    { transitionId: 'edge-0', symbol: '1' },
    { transitionId: 'edge-1', symbol: '1' },
  ]);
  assert.deepEqual(result.transitionSymbols, impact.transitionSymbols);
  assert.deepEqual(editorState.alphabet, ['0']);
  assert.deepEqual(editorState.transitions, [
    { id: 'edge-0', symbols: ['0'] },
    { id: 'edge-1', symbols: [] },
  ]);
});

test('removes PDA stack operations that consume a removed input symbol', () => {
  const editorState = {
    selectedType: 'PDA',
    alphabet: ['a', 'b'],
    transitions: [
      {
        id: 'edge-0',
        symbols: [],
        stackOperations: [
          { input: 'a', pop: 'Z', push: 'ZA' },
          { input: 'b', pop: 'A', push: '' },
          { input: 'ε', pop: 'Z', push: 'Z' },
        ],
      },
    ],
  };

  const impact = removeAlphabetSymbolFromEditorState(editorState, 'a');

  assert.equal(impact.stackOperations.length, 1);
  assert.deepEqual(impact.stackOperations[0], {
    transitionId: 'edge-0',
    operationIndex: 0,
    operation: { input: 'a', pop: 'Z', push: 'ZA' },
  });
  assert.deepEqual(editorState.alphabet, ['b']);
  assert.deepEqual(editorState.transitions[0].stackOperations, [
    { input: 'b', pop: 'A', push: '' },
    { input: 'ε', pop: 'Z', push: 'Z' },
  ]);
});
