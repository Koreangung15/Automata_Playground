import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canRedoEditorHistory,
  canUndoEditorHistory,
  commitEditorHistory,
  createEditorHistory,
  redoEditorHistory,
  undoEditorHistory,
} from './editor-history.js';

function makeState() {
  return { selectedType: 'DFA', alphabet: ['0'], states: [], transitions: [] };
}

test('undoes and redoes committed editor snapshots', () => {
  const state = makeState();
  const history = createEditorHistory(state);
  state.states.push({ id: 'node-0' });
  commitEditorHistory(history, state);

  assert.equal(canUndoEditorHistory(history), true);
  assert.deepEqual(undoEditorHistory(history).states, []);
  assert.equal(canRedoEditorHistory(history), true);
  assert.equal(redoEditorHistory(history).states.length, 1);
});

test('does not record duplicates and clears redo after a new branch', () => {
  const state = makeState();
  const history = createEditorHistory(state);
  assert.equal(commitEditorHistory(history, state), false);

  state.alphabet.push('1');
  commitEditorHistory(history, state);
  undoEditorHistory(history);
  state.alphabet = ['x'];
  commitEditorHistory(history, state);

  assert.equal(canRedoEditorHistory(history), false);
  assert.deepEqual(undoEditorHistory(history).alphabet, ['0']);
});

test('limits retained snapshots', () => {
  const state = makeState();
  const history = createEditorHistory(state, 3);
  for (let index = 1; index <= 4; index += 1) {
    state.alphabet = [String(index)];
    commitEditorHistory(history, state);
  }

  assert.equal(history.entries.length, 3);
  assert.deepEqual(undoEditorHistory(history).alphabet, ['3']);
});
