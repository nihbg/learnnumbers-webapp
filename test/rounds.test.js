import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVEL_RANGES, nextTarget } from '../js/rounds.js';

test('level ranges match spec D3', () => {
  assert.deepEqual(LEVEL_RANGES, { 1: [1, 3], 2: [0, 5], 3: [0, 9] });
});

test('first round of any level is always 1', () => {
  for (const level of [1, 2, 3]) {
    for (let i = 0; i < 20; i++) {
      assert.equal(nextTarget(level, null, true), 1);
    }
  }
});

test('targets stay within the level range', () => {
  for (const level of [1, 2, 3]) {
    const [lo, hi] = LEVEL_RANGES[level];
    for (let i = 0; i < 200; i++) {
      const t = nextTarget(level, null, false);
      assert.ok(t >= lo && t <= hi, `level ${level} target ${t} out of range`);
    }
  }
});

test('target never repeats the previous target', () => {
  for (const level of [1, 2, 3]) {
    for (let i = 0; i < 200; i++) {
      const prev = nextTarget(level, null, false);
      const next = nextTarget(level, prev, false);
      assert.notEqual(next, prev);
    }
  }
});

test('unknown level throws', () => {
  assert.throws(() => nextTarget(4, null, false));
});
