import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createResponsiveLayoutState,
  getResponsiveLayoutMode,
  updateResponsiveLayoutState,
} from './responsive-layout.js';

test('responsive layout mode follows the phone, tablet, and desktop boundaries', () => {
  assert.equal(getResponsiveLayoutMode(0), 'phone');
  assert.equal(getResponsiveLayoutMode(699), 'phone');
  assert.equal(getResponsiveLayoutMode(700), 'tablet');
  assert.equal(getResponsiveLayoutMode(1099), 'tablet');
  assert.equal(getResponsiveLayoutMode(1100), 'desktop');
});

test('responsive layout state preserves the selected panel across resize', () => {
  const initial = createResponsiveLayoutState(390, 'run');
  const rotated = updateResponsiveLayoutState(initial, { width: 844 });
  const desktop = updateResponsiveLayoutState(rotated, { width: 1440 });

  assert.deepEqual(initial, { mode: 'phone', activePanel: 'run' });
  assert.deepEqual(rotated, { mode: 'tablet', activePanel: 'run' });
  assert.deepEqual(desktop, { mode: 'desktop', activePanel: 'run' });
});

test('responsive layout state ignores unknown panel names', () => {
  const initial = createResponsiveLayoutState(390, 'unknown');
  const updated = updateResponsiveLayoutState(initial, { activePanel: 'other' });

  assert.equal(initial.activePanel, 'build');
  assert.equal(updated.activePanel, 'build');
});
