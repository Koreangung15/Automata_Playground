import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatTmOperation,
  formatTmOperations,
} from './tm-operation-panel.js';

test('formats TM operation labels independently from the DOM controller', () => {
  assert.equal(
    formatTmOperation({ read: '0', write: '1', move: 'R' }),
    '[0 → 1]R',
  );
  assert.equal(
    formatTmOperations([
      { read: '0', write: '1', move: 'R' },
      { read: '□', write: '□', move: 'L' },
    ]),
    '[0 → 1]R, [□ → □]L',
  );
});
