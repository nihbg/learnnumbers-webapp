import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placeDots } from '../js/placement.js';

function assertInvariants(dots, width, height) {
  const minDim = Math.min(width, height);
  const r = minDim / 10;
  for (const d of dots) {
    assert.equal(d.r, r, 'radius must be minDim/10');
    assert.ok(d.x >= d.r && d.x <= width - d.r, `x ${d.x} out of bounds`);
    assert.ok(d.y >= d.r && d.y <= height - d.r, `y ${d.y} out of bounds`);
    assert.ok(d.hue >= 0 && d.hue < 360, 'hue in 0..360');
  }
  for (let i = 0; i < dots.length; i++) {
    for (let j = i + 1; j < dots.length; j++) {
      const dist = Math.hypot(dots[i].x - dots[j].x, dots[i].y - dots[j].y);
      assert.ok(dist >= 2 * r + r / 2, `dots ${i},${j} too close: ${dist}`);
    }
  }
}

test('zero dots returns empty array', () => {
  assert.deepEqual(placeDots(0, 800, 600), []);
});

test('one dot is inside bounds with correct radius', () => {
  const dots = placeDots(1, 800, 600);
  assert.equal(dots.length, 1);
  assertInvariants(dots, 800, 600);
});

test('nine dots satisfy invariants on a phone portrait dot area', () => {
  const dots = placeDots(9, 390, 500);
  assert.equal(dots.length, 9);
  assertInvariants(dots, 390, 500);
});

test('nine dots satisfy invariants on a small square area (fallback path)', () => {
  const dots = placeDots(9, 200, 200);
  assert.equal(dots.length, 9);
  assertInvariants(dots, 200, 200);
});

test('nine dots satisfy invariants on a wide landscape dot area', () => {
  const dots = placeDots(9, 900, 300);
  assert.equal(dots.length, 9);
  assertInvariants(dots, 900, 300);
});

test('deterministic with a seeded rng', () => {
  let seed = 42;
  const rng = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const a = placeDots(5, 500, 500, rng);
  seed = 42;
  const b = placeDots(5, 500, 500, rng);
  assert.deepEqual(a, b);
});

test('invalid counts throw', () => {
  assert.throws(() => placeDots(-1, 500, 500));
  assert.throws(() => placeDots(10, 500, 500));
  assert.throws(() => placeDots(3, 0, 500));
});
