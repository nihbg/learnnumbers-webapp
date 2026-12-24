# Counting Game Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the complete client-side Counting Game for Kids from `LearnNumbers-Spec.md` v2 (ages 3–4, levels 1–3, endless sessions, PWA, custom audio).

**Architecture:** Vanilla HTML/CSS/JS ES modules, no build step. Pure, DOM-free `placement.js` and `rounds.js` (unit-tested with `node --test`); `audio.js` and `storage.js` wrap browser APIs; `main.js` owns the state machine and SVG rendering. Pre-recorded MP3s generated with gTTS; SpeechSynthesis is the fallback.

**Tech Stack:** HTML5, CSS (100dvh, safe-area insets, Pointer Events), SVG `<circle>`, IndexedDB + localStorage, Service Worker, `node --test`, Python + gTTS + Pillow for assets.

**Spec:** `LearnNumbers-Spec.md` (v2, 308 lines)

## Global Constraints

- Range 0–9 only; L1 targets 1–3, L2 targets 0–5, L3 targets 0–9; first round of a session is always 1; never repeat the previous target.
- Dot radius = `min(dotAreaWidth, dotAreaHeight) / 10`; dots fully inside, pairwise centre distance ≥ `2r + r/2`; HSL saturation 70–100%, lightness 55–75%.
- Portrait layout 55% dots / 45% pad; landscape 60% / 40%; minimum touch target 48×48 px.
- Session = endless (no round limit). Correct = digit alone (praise off by default), input locked during audio; wrong = "Try again", same dots; `*`/`#` speak star/hash and advance with no score.
- Hint after 3 wrong presses in a round: highlight dots one by one, speaking 1..target, then unlock.
- 0-dot round shows a faint dashed ghost circle.
- No data leaves the device; localStorage = level/mute/captions only; IndexedDB = custom audio only.
- PWA: manifest `standalone`, icons 192/512/maskable + apple-touch-icon, cache-first versioned service worker.

## Review Focus

- Degenerate viewport (narrow dot area) — placement must still finish via grid fallback; test `placeDots(9, 200, 200)`.
- Audio file missing mid-session — fallback must not lock input forever; test by deleting a file path in the audio module logic.
- Resize mid-round — re-place same target, no audio, no score change (verified in code review + manual check).
- Rapid double-tap on a key — LOCKED state must swallow the second press; test in main.js logic review.
- Custom audio corrupt — treat as absent, fall back to shipped file then TTS.

---

### Task 1: Pure logic — placement + rounds (TDD)

**Files:**
- Create: `js/placement.js`, `js/rounds.js`
- Test: `test/placement.test.js`, `test/rounds.test.js`

**Interfaces:**
- `placement.js` produces: `placeDots(count, width, height, rng = Math.random)` → `Array<{x, y, r, hue}>` (empty array for count 0; `r = min(width, height) / 10`).
- `rounds.js` produces: `LEVEL_RANGES = {1: [1,3], 2: [0,5], 3: [0,9]}`, `nextTarget(level, previousTarget, isFirstRound, rng = Math.random)` → integer in range, `1` when `isFirstRound`, never `previousTarget` otherwise.

- [ ] Write failing tests for both modules (invariants: bounds, pairwise distance, radius, count; ranges, first-round rule, no repeat).
- [ ] Run `node --test test/` — expect FAIL (modules missing).
- [ ] Implement `placement.js` (rejection sampling, 200 attempts/dot → jittered grid → unjittered grid; hue 0–360, adjacent hue separation best-effort) and `rounds.js`.
- [ ] Run `node --test test/` — expect PASS.

### Task 2: Shell, layout, keypad

**Files:** `index.html`, `styles.css`

- [ ] Dot area (black, SVG), pad area (3×4 button grid: 1–9, `*`, `0`, `#`), START level-select overlay, END overlay, parent settings panel, mute/caption toggles, exit button, caption/live region.
- [ ] CSS: 100dvh, safe-area insets, portrait 55/45 and landscape 60/40 via `orientation` media queries, 48 px keys, `touch-action: manipulation`, reduced-motion / contrast handling.

### Task 3: Audio + storage

**Files:** `js/audio.js`, `js/storage.js`, `audio/*.mp3`, `audio/CREDITS.txt`, `tools/generate-audio.py`

- [ ] `storage.js`: localStorage prefs (level/mute/captions) + IndexedDB `customAudio` store (get/set/delete/clear, 2 MB check).
- [ ] `audio.js`: unlock on first interaction, sequential playback via one `<audio>` element, custom-override precedence, file → SpeechSynthesis fallback, praise rotation, `setMuted`, `preload`.
- [ ] Generate real MP3s (gTTS, en): 0–9, star, hash, wrong ("Try again"), praise/great, praise/yes, praise/well-done. Record provenance in CREDITS.txt.

### Task 4: Game loop

**Files:** `js/main.js`

- [ ] State machine START → PRESENTING → LOCKED → END; render dots as SVG circles; Pointer Events + physical keyboard (`0–9`, `*`, `#`, `Esc`, `Enter`); correct/wrong/`*`/`#` handling; endless sessions and score; hint mode; zero ghost circle; resize/orientation re-place; parent settings (1.5 s hold, import/preview/reset); mute/caption toggles.

### Task 5: PWA + icons

**Files:** `manifest.webmanifest`, `sw.js`, `icons/*`, `tools/generate-icons.py`

- [ ] Icons 192/512/maskable/apple-touch-icon (Pillow, black background, bright dots motif); manifest `standalone`, `theme_color #000000`; cache-first versioned service worker; register in main.js.

### Task 6: Verify

- [ ] `node --test test/` passes; serve via `python3 -m http.server`; curl 200 for index, manifest, sw, a sample audio file, icons.
- [ ] Manual checklist against spec acceptance criteria 1–14 (portrait/landscape, mouse/touch/keyboard).
- [ ] Write `README.md` (run, replace audio, add language pack).
