import test from 'node:test';
import assert from 'node:assert/strict';
import { createExampleEditorState } from './editor-state.js';
import { validateDfa } from './dfa-validation.js';
import { validateNfa } from './nfa-validation.js';
import { validateEnfa } from './enfa-validation.js';
import { validatePda } from './pda-validation.js';
import { validateTm } from './tm-validation.js';

test('provides valid DFA, NFA, ENFA, PDA, and TM examples', () => {
  const examples = [
    ['DFA', validateDfa],
    ['NFA', validateNfa],
    ['ENFA', validateEnfa],
    ['PDA', validatePda],
    ['TM', validateTm],
  ];

  examples.forEach(([type, validate]) => {
    const example = createExampleEditorState(type);
    assert.equal(example.selectedType, type);
    assert.equal(validate(example).valid, true, `${type} example must be valid`);
  });
});

test('keeps TM metadata isolated from other example types', () => {
  const tm = createExampleEditorState('TM');
  const dfa = createExampleEditorState('DFA');

  assert.deepEqual(tm.tapeAlphabet, ['0', '1', '□']);
  assert.equal(tm.blankSymbol, '□');
  assert.deepEqual(dfa.tapeAlphabet, []);
  assert.equal(dfa.blankSymbol, '');
});
