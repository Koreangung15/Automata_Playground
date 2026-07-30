import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatPdaOperation,
  formatPdaOperations,
} from './pda-operation-panel.js';

test('formats PDA operation labels independently from the DOM controller', () => {
  assert.equal(
    formatPdaOperation({ input: 'a', pop: 'Z', push: 'ZA' }),
    'a [Z → ZA]',
  );
  assert.equal(
    formatPdaOperations([
      { input: 'a', pop: 'Z', push: 'ZA' },
      { input: 'ε', pop: 'Z', push: '' },
    ]),
    'a [Z → ZA], ε [Z → ε]',
  );
});
