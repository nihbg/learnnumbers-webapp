// Pure dot placement for the dot area (spec §4). No DOM access.
// placeDots(count, width, height, rng) -> [{x, y, r, hue}]
//   r = min(width, height) / 10 (spec §4.1)
//   every dot fully inside; pairwise centre distance >= 2r + r/2 (spec §4.2)
//   hue in [0, 360); saturation/lightness are applied at render time.

const MAX_ATTEMPTS_PER_DOT = 200;

export function placeDots(count, width, height, rng = Math.random) {
  if (!Number.isInteger(count) || count < 0 || count > 9) {
    throw new RangeError(`count must be an integer 0-9, got ${count}`);
  }
  if (!(width > 0) || !(height > 0)) {
    throw new RangeError(`width/height must be > 0, got ${width}x${height}`);
  }
  if (count === 0) return [];

  const r = Math.min(width, height) / 10;
  const minDist = 2 * r + r / 2;
  const dots = [];

  for (let i = 0; i < count; i++) {
    let placed = null;
    for (let attempt = 0; attempt < MAX_ATTEMPTS_PER_DOT; attempt++) {
      const x = r + rng() * (width - 2 * r);
      const y = r + rng() * (height - 2 * r);
      if (dots.every((d) => Math.hypot(d.x - x, d.y - y) >= minDist)) {
        placed = { x, y };
        break;
      }
    }
    if (!placed) {
      // Fallback: jittered grid (spec §4.3 step 2). The 3x3 grid always
      // fits at this radius, so this path is a guarantee, not a hope.
      const grid = gridPlacement(count, width, height, r, minDist, rng);
      if (grid) return grid;
      // Last resort: unjittered grid with a slightly smaller radius.
      return gridPlacement(count, width, height, r, minDist, () => 0.5, false);
    }
    dots.push({ ...placed, r, hue: pickHue(dots, rng) });
  }
  return dots;
}

function pickHue(placedDots, rng) {
  // Best-effort: avoid hues within 30° of a nearby dot. One retry, then accept.
  for (let attempt = 0; attempt < 2; attempt++) {
    const hue = Math.floor(rng() * 360);
    const clashes = placedDots.some(
      (d) => Math.min(Math.abs(d.hue - hue), 360 - Math.abs(d.hue - hue)) <= 30,
    );
    if (!clashes) return hue;
  }
  return Math.floor(rng() * 360);
}

function gridPlacement(count, width, height, r, minDist, rng, jitter = true) {
  const maxCols = Math.max(1, Math.floor((width - 2 * r) / minDist) + 1);
  const maxRows = Math.max(1, Math.floor((height - 2 * r) / minDist) + 1);
  for (let cols = Math.min(count, maxCols); cols >= 1; cols--) {
    const rows = Math.ceil(count / cols);
    if (rows > maxRows) continue;
    // Cell centres spread evenly across the legal inset region.
    const xSpan = width - 2 * r;
    const ySpan = height - 2 * r;
    const xs = [];
    const ys = [];
    for (let c = 0; c < cols; c++) {
      xs.push(r + (cols === 1 ? xSpan / 2 : (c * xSpan) / (cols - 1)));
    }
    for (let rw = 0; rw < rows; rw++) {
      ys.push(r + (rows === 1 ? ySpan / 2 : (rw * ySpan) / (rows - 1)));
    }
    // Shuffle cell order so dots are not left-to-right by target count.
    const cells = [];
    for (const y of ys) for (const x of xs) cells.push({ x, y });
    for (let i = cells.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [cells[i], cells[j]] = [cells[j], cells[i]];
    }
    const jitterMax = jitter ? r / 4 : 0; // keep inside legal region & spacing
    const dots = [];
    for (let i = 0; i < count; i++) {
      const cell = cells[i];
      const x = clamp(
        cell.x + (rng() * 2 - 1) * jitterMax,
        r,
        width - r,
      );
      const y = clamp(
        cell.y + (rng() * 2 - 1) * jitterMax,
        r,
        height - r,
      );
      dots.push({ x, y, r, hue: Math.floor(rng() * 360) });
    }
    // A shuffled grid with even spacing can still jitter two neighbours
    // together; verify and fall back to the unjittered version if needed.
    const ok = dots.every((d, i) =>
      dots.every(
        (e, j) =>
          i === j || Math.hypot(d.x - e.x, d.y - e.y) >= minDist,
      ),
    );
    if (ok || !jitter) return dots;
    return gridPlacement(count, width, height, r, minDist, () => 0.5, false);
  }
  return null;
}

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}
