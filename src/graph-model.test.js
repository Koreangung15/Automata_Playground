import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatStateReference,
  formatTransitionReference,
} from './graph-model.js';

test('formats state references with stable id and visible label', () => {
  const editorState = {
    states: [{ id: 'node-0', label: 'q_0' }],
    transitions: [],
  };

  assert.equal(formatStateReference(editorState, 'node-0'), 'node-0 (q_0)');
});

test('formats transition references with endpoint labels', () => {
  const editorState = {
    states: [
      { id: 'node-0', label: 'q_0' },
      { id: 'node-1', label: 'q_1' },
    ],
    transitions: [{ id: 'edge-0', from: 'node-0', to: 'node-1' }],
  };

  assert.equal(formatTransitionReference(editorState, 'edge-0'), 'edge-0 (q_0 -> q_1)');
});

test('formats incomplete transition references without throwing', () => {
  const editorState = {
    states: [{ id: 'node-0', label: 'q_0' }],
    transitions: [{ id: 'edge-1', from: 'node-0', to: null }],
  };

  assert.equal(formatTransitionReference(editorState, 'edge-1'), 'edge-1 (q_0 -> ?)');
});
