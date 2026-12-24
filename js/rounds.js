// Pure round generation (spec §7.2). No DOM access.
// nextTarget(level, previousTarget, isFirstRound, rng) -> integer target.

export const LEVEL_RANGES = Object.freeze({
  1: Object.freeze([1, 3]),
  2: Object.freeze([0, 5]),
  3: Object.freeze([0, 9]),
});

// Sessions are endless by default: there is no round limit, so no
// SESSION_ROUNDS constant. A session ends only via Esc / the exit button.
export function nextTarget(level, previousTarget, isFirstRound, rng = Math.random) {
  const range = LEVEL_RANGES[level];
  if (!range) throw new RangeError(`unknown level: ${level}`);
  if (isFirstRound) return 1; // guaranteed easy win (spec §7.2)
  const [lo, hi] = range;
  const candidates = [];
  for (let t = lo; t <= hi; t++) {
    if (t !== previousTarget) candidates.push(t);
  }
  return candidates[Math.floor(rng() * candidates.length)];
}
