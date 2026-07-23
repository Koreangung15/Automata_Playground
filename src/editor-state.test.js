import test from 'node:test';
import assert from 'node:assert/strict';
import { createExampleEditorState } from './editor-state.js';
import { validateDfa } from './dfa-validation.js';
import { validateNfa } from './nfa-validation.js';
import { validateEnfa } from './enfa-validation.js';

test('provides valid DFA, NFA, and ENFA examples', () => {
  const examples = [
    ['DFA', validateDfa],
    ['NFA', validateNfa],
    ['ENFA', validateEnfa],
  ];

  examples.forEach(([type, validate]) => {
    const example = createExampleEditorState(type);
    assert.equal(example.selectedType, type);
    assert.equal(validate(example).valid, true, `${type} example must be valid`);
  });
});
