# Counting Game for Kids — Specification v2

**Status:** Approved for implementation (v2)
**Supersedes:** v1 (29-line draft)
**Primary audience:** Children aged 3–4. Levels 2–3 are a gentle stretch for the same age group, not a different age band.
**Platform:** Single-page web app, client-side only, no build step required.

## 0. Decisions made in v2 (what changed and why)

| # | Decision | Rationale |
|---|----------|-----------|
| D1 | Number range is **0–9 only**. "0 to 10" from v1 is dropped. | A single-key phone pad cannot enter 10. Adding two-key entry would double the input model for one extra number. |
| D2 | Default audio: **pre-recorded files**, with `SpeechSynthesis` as fallback only. | Consistent, child-friendly voice; works offline; fallback guarantees no silence on a missing file. |
| D3 | Target range per level: **L1 = 1–3, L2 = 0–5, L3 = 0–9**. Full pad always enabled. | Introduces 0 (special case) only in L2; keys outside the level's range still count as "Wrong" so the whole pad is practised. |
| D4 | Session = **endless by default** — no round limit, no forced end screen. Ends only via `Esc` / the exit button. | Play continues until the child (or parent) stops; a fixed limit interrupted the flow. The round badge shows the running round number with no "of N". |
| D5 | Correct = **the number alone** (celebration animation + digit audio), input locked during audio. Praise sounds are **off by default and reset to off at the start of every session**, enabled only via the 🎉 toggle for the current session. Wrong = **"Try again"**, same dots stay. `*`/`#` = speak the symbol name ("star" / "hash"), advance (skipped round, no score). | The digit name is the stimulus; a praise line before it buries the number being taught. Visual celebration + the digit gives the "successful prediction" feeling without extra audio. |
| D6 | Layout ratio: **dots 55% / pad 45% in portrait, dots 60% / pad 40% in landscape**. | 50/50 either squeezes the pad on tall phones or wastes landscape width. |
| D7 | Dots rendered as **SVG `<circle>` elements** in a viewBox matched to the dot area. | Crisp scaling on resize, accessible, and placement math stays in one coordinate space. |
| D8 | Tech: **vanilla HTML + CSS + JS**, no framework, no build step, system fonts only. | "Client-side, no data" is best served by the simplest hostable artifact. |

Open items left to the builder are marked **[builder call]** in the text below.

## 1. Overview

### 1.1 Purpose

Teach 3–4-year-olds to count objects from 0 to 9 by recognising how many bright dots are shown, and to become familiar with the layout of a phone numeric keypad (digits 0–9, `*`, `#`) by pressing keys and hearing the number or symbol name spoken aloud.

### 1.2 Users

- **Child (primary):** pre-reader, plays with mouse or touch, may use a physical keyboard. No reading ability is assumed; all feedback is audio + large visual change.
- **Parent/caregiver (secondary):** picks the level, replaces audio with their child's voice, toggles sound/captions, views the end-of-session summary.

### 1.3 Goals

- G1. A child can count dots up to 3 (L1), then 5 (L2), then 9 (L3) and press the matching key.
- G2. Every key press produces immediate spoken feedback.
- G3. Zero external data collection; the app works fully offline after first load.
- G4. Installable on Android as a standalone app icon.

### 1.4 Non-goals

- No accounts, profiles, cloud sync, multiplayer, ads, external links, or timers/pressure.
- No numbers above 9, no arithmetic (+/−), no writing/typing letters.
- No backend server beyond static file hosting.

### 1.5 Anti-goals (failure even if it "works")

- A round that can be skipped without the child hearing a number (except `*`/`#` exploration).
- Any network request after first load except the optional TTS fallback (which is on-device).
- A correct press that gives no visible sign it was correct.

## 2. Definitions

| Term | Meaning |
|------|---------|
| **Dot area** | The first screen region (upper in portrait, left in landscape) showing the black field and dots. |
| **Pad area** | The second screen region (lower in portrait, right in landscape) showing the keypad. |
| **Round** | One dot distribution + one expected answer, from generation until the child presses the correct digit, `*`, or `#`. |
| **Session** | Endless: rounds continue until `Esc` / the exit button is pressed, then the end screen. |
| **Target** | The number of dots in the current round. |
| **Level** | L1 / L2 / L3, defining the target range (D3). |
| **Custom audio** | A parent-recorded override for one of the standard audio keys, stored on-device only. |

## 3. Layout

- The web page **is** the screen. The app fills `100dvh` (fallback: `100vh`) and `100vw`, with `env(safe-area-inset-*)` padding applied at the outer edges.
- **Portrait** (`height > width`): dot area on top, 55% of height; pad area below, 45%.
- **Landscape** (`width > height`): dot area on the left, 60% of width; pad area on the right, 40%.
- Orientation is detected with `matchMedia('(orientation: portrait)')`; on change, the current round is re-laid out (see §4.4) — never stretched.
- Keypad: 3 columns × 4 rows, phone order: `1 2 3 / 4 5 6 / 7 8 9 / * 0 #`.
- Minimum touch target: **48 × 48 CSS px** for every key and control. Keys flex to fill the pad area; if the pad area is too small for 48 px keys, the pad area ratio takes precedence over the ratio above (keys never shrink below 48 px).
- `touch-action: manipulation` and `user-select: none` on the whole app to prevent double-tap zoom, scroll, and text selection. The page itself never scrolls.
- The dot area background is black (`#000`). The pad area uses a light, high-contrast background distinct from black so the two halves are distinguishable at a glance. **[builder call: exact palette, but pad background must have contrast ≥ 4.5:1 against key labels.]**

## 4. Dot area

### 4.1 Appearance

- The dot area contains only the black field and the dots. No numbers, counters, or hints are shown during a round (except the hint mode in §7.5 and the empty-state cue in §7.6).
- Each dot is a filled circle with a thin stroke of the **same hue, 15–20 lightness points darker** than the fill (v1 said "border and fill the same colour", which makes the border invisible; the hue match keeps v1's intent while the stroke remains visible).
- Dot colour: random hue 0–360°, **saturation 70–100%, lightness 55–75%** (HSL). This guarantees visibility on black without a lookup table. Where placement allows, adjacent dots (centre distance < 2.5 diameters) should differ by > 30° of hue; if a candidate violates this, retry its colour once before accepting it.
- Dot radius: **`r = min(dotAreaWidth, dotAreaHeight) / 10`** (diameter = 1/5 of the smaller dimension of the dot area, as in v1). The radius is recomputed from the live dot-area size on every layout; it is never a fixed pixel value.

### 4.2 Placement rules (hard requirements)

- Every dot is **fully inside** the dot area: centre must satisfy `r ≤ x ≤ width − r` and `r ≤ y ≤ height − r`.
- No two dots overlap: centre distance between any pair ≥ **2r + gap**, where `gap = r / 2` (edge-to-edge gap of at least a quarter diameter).
- 0 dots is a valid distribution (see §7.6); 1–9 dots use the algorithm below.

### 4.3 Placement algorithm (must guarantee success)

1. **Rejection sampling first.** For each dot in order, draw a uniform random centre in the legal inset region. Accept if it satisfies §4.2 against all already-placed dots. Up to **200 attempts per dot** (4,000 total is not required; per-dot is enough and bounded).
2. **Jittered-grid fallback** if any dot exhausts its attempts: compute the maximum `cols × rows` grid such that `cols × (2r + gap) ≤ width` and `rows × (2r + gap) ≤ height`, shuffle the cell order, and place each dot at its cell centre jittered by up to ±`gap/2` in each axis (bounded so §4.2 still holds). This always succeeds for 9 dots at the §4.1 radius: 9 circles of diameter 0.2 × min-dimension plus gap fit in a 3×3 arrangement in either orientation.
3. **Last resort:** unjittered grid. If even a 3×3 grid cannot fit (degenerate viewport < ~3.3 × min-dimension), reduce the effective radius for this round to `min(width, height) / 12` and retry the grid once. **[builder call: log this case; it should never occur on real phones/tablets.]**

### 4.4 Resize / orientation change mid-round

- When the dot area resizes (orientation change, window resize, browser chrome show/hide), re-run §4.3 for the **current target count** and re-render. The target, attempts, and score do not change.
- Input is locked for the duration of a re-layout (typically a single frame); no audio is played for a re-layout.

## 5. Keypad (pad area)

- Keys are `<button>` elements (real buttons for focus, keyboard, and screen readers), not divs.
- Interaction via **Pointer Events** (`pointerdown` for the press, visual active state on `pointerdown`/`pointerup`/`pointercancel`/`pointerleave`). One code path serves mouse, touch, and stylus.
- Optional haptic feedback: `navigator.vibrate(10)` on a valid press if available; failure is silent.
- **Physical keyboard** behaves identically to pad taps: `0–9`, `*`, `#` act as their keys; `Esc` ends the session early (§7.3); `Enter` on the end screen restarts. Key auto-repeat (`event.repeat`) is ignored.
- Keys are never disabled by level. A digit outside the current level's target range is simply a wrong answer (§7.4).

## 6. Audio

### 6.1 File set (default)

All files live in `audio/<locale>/` (en, bg) and are named by key, so replacing one file replaces one sound:

| Key | File | Spoken content |
|-----|------|----------------|
| Digits | `audio/<locale>/0.mp3` … `audio/<locale>/9.mp3` | "zero"…"nine" / "нула"…"девет" |
| Star | `audio/<locale>/star.mp3` | "star" / "звезда" |
| Hash | `audio/<locale>/hash.mp3` | "hash" / "решетка" |
| Wrong | `audio/<locale>/wrong.mp3` | "Try again" / "Опитай отново" (gentle; not the harsh "Wrong" of v1) |
| Praise | `audio/<locale>/praise/great.mp3`, `audio/<locale>/praise/yes.mp3`, `audio/<locale>/praise/well-done.mp3` | **Off by default.** When the 🎉 toggle is on, rotated randomly before the digit on a correct press, and once on the END screen |
| Hint count-up | Reuses `audio/<locale>/1.mp3` … `audio/<locale>/9.mp3` (§7.5) | — |

- Format: MP3 first; each `<audio>` also offers an OGG source as fallback. Record the licence and source of every shipped file in `audio/CREDITS.txt` (requirement from v1: "free-licensed").
- Language/locale: **choice among eleven languages** — English (en-US), Bulgarian (bg-BG), Romanian (ro-RO), Serbian (sr-RS, Latin), Croatian (hr-HR), Macedonian (mk-MK, Cyrillic), Albanian (sq-AL), Turkish (tr-TR), Greek (el-GR), Hebrew (he-IL), Ukrainian (uk-UA) — English by default, persisted in `localStorage` (`cg:lang`). The choice is made on the START screen (flag buttons) and can be cycled mid-session with the header language button. All spoken words, praise, captions, prompts, badges, and static UI text come from `js/i18n.js` (`LOCALES`); audio lives in `audio/<locale>/`, the TTS fallback uses the locale's `ttsLang` (Macedonian files use the closest Cyrillic voice, bg, since Google Translate TTS has no mk voice), and custom-audio overrides are keyed per language (`<locale>:<key>`).
- Pronunciation of 0 is **"zero"** everywhere.

### 6.2 Playback

- One shared `<audio>` element (or a small pool) plays sounds sequentially; sounds are never overlapped. Input is locked while audio plays (§7.1).
- **Unlock on first interaction:** the first `pointerdown` or `keydown` anywhere resumes the `AudioContext`/audio element (autoplay policy). No sound is attempted before that.
- **Preload:** after first interaction, preload all digit/star/hash/wrong files (low priority; `preload="auto"`). Praise files may load lazily.
- **Fallback:** if a file fails to load (HTTP error, decode error, or custom override corrupt), use `SpeechSynthesis` with `lang = DEFAULT_LOCALE`, `rate = 0.9`, `pitch = 1.1`, preferring a child/female voice if the platform lists one. If `speechSynthesis` is also unavailable, show the caption text only — the game must never go silent without a visible cue.
- A mute toggle (speaker icon, pad area corner) silences all audio; its state persists in `localStorage` (device-only, §11).

## 7. Gameplay

### 7.1 State machine

```
START ──(level chosen)──▶ PRESENTING ──(correct/*/#)──▶ LOCKED (audio)
   ▲                          │  ▲                              │
   │                          │  └──────(audio ends + 300 ms)───┘
   │                          └──(wrong)──▶ PRESENTING (same dots)
   │                                                             │
   └──────────(Esc / exit button — endless otherwise)──▶ END ───┘
```

- **START:** level-select screen (L1 recommended badge, L2, L3). No dots, no keypad required. First visit defaults to L1; last-used level is remembered in `localStorage`.
- **PRESENTING:** dots visible, input enabled. The only state in which wrong/correct presses are processed.
- **LOCKED:** audio is playing or the celebration/hint animation is running. All presses (pad, touch, keyboard) are ignored — no queueing.
- **END:** summary screen (§7.3). Presses other than `Enter`/buttons do nothing.

### 7.2 Round generation

- Session length: **endless by default**. There is no round limit and no automatic END; the next round is generated after every correct/`*`/`#` press, indefinitely (first round = 1, no immediate repeats — §7.2). The badge shows "Round N" with no total.
- **First round of a session is always target 1** (in every level) — a guaranteed easy win that teaches the loop.
- Subsequent targets are uniform random within the level range, **excluding the previous round's target** (no immediate repeats). A target may recur after an intervening different target.
- **`*`/`#` advance counts as a completed round** with no score (§7.4). The next round's target is generated excluding the just-shown target.
- Generation is pure logic (given level, previous target, RNG) and must be unit-testable without a DOM.

### 7.3 End of session

- Triggered by: `Esc` or the visible **exit button** (pad area corner, labelled "✕" / "End") only.
- END screen shows: rounds completed, **first-try correct count out of rounds completed** (e.g. "You got 7 out of 10 first time!"), a praise sound **only if praise is enabled**, and a large **"Play again"** button. `Enter` restarts with the same level.
- Closing the window/browser ends the game with no persistence of score — stated behaviour, not a bug. There is no save/resume.

### 7.4 Press handling

| Press | In PRESENTING |
|-------|----------------|
| Correct digit (== target) | **Default: play the digit's audio alone.** If praise is enabled (🎉 toggle, off by default and reset to off at every session start), play a random praise file first, then the digit. Celebrate: dots scale/fade over ~400 ms (respect `prefers-reduced-motion`: instant swap instead) — the visual celebration is the success signal, not extra words. Lock input; after audio ends + 300 ms, generate the next round (or END). First-try correct increments the score. |
| Wrong digit | Play `wrong.mp3` ("Try again"). Keep the same dots. Flash the pressed key (e.g. brief desaturate/shake, 300 ms). `attempts++` for this round. Input unlocked after audio ends. |
| `*` | Play `star.mp3`. Advance to the next round (no score, no wrong). |
| `#` | Play `hash.mp3`. Advance to the next round (no score, no wrong). |

### 7.5 Hints (after repeated misses)

- After **3 wrong presses in one round**, enter hint mode (still PRESENTING, input locked during the count-up): highlight dots one at a time, ~800 ms apart, speaking `1, 2, 3, …` up to the target using the digit files. Then unlock input; the child still presses the digit themselves. Hints are unlimited, but each hint resets that round's `attempts` to 0.
- Hints are the only time a count is ever spoken before the child answers.

### 7.6 Zero is special

- A 0-dot round in **L2 only** shows an **empty black field with one faint, pulsing dashed outline circle** at the centre (a "ghost" dot, not a real dot) so the empty field reads as intentional, not broken. On the **most difficult level (L3), the tip is removed: a 0-dot round is a plain empty black field with no ghost circle**. The ghost is decorative (`aria-hidden`), and does not count as a dot.
- Pressing `0` on a 0-dot round is correct and plays `audio/<locale>/0.mp3` ("zero" / "нула") alone (praise first only if praise is enabled).

### 7.7 Levels

- L1: targets 1–3 (default for 3–4-year-olds; no zero). L2: 0–5 (introduces zero and 4–5). L3: 0–9 (full range).
- No unlock gating: any level is selectable from START. The level is shown on the START screen and in the pad-area corner during play, so a parent can confirm what is running.
- Level change mid-session is not allowed; it takes effect on the next session.

## 8. Custom audio (parent feature)

- Purpose (from v1): parents replace standard sounds with recordings of their child's voice.
- **Access:** press and hold the small parent button (⚙, pad-area corner) for **1.5 s** to open the settings panel. A tap does nothing (avoids accidental opens by children).
- **Storage:** overrides are blobs in **IndexedDB** (`learnnumbers` database, `customAudio` store keyed by audio key: `0`–`9`, `star`, `hash`, `wrong`, `praise`). `localStorage` is never used for audio.
- **Import:** file picker (`accept="audio/*"`, max 2 MB per file). The audio key is chosen explicitly in the UI ("Replace: 3"), not inferred from the filename, so a misnamed file cannot overwrite the wrong sound. On import: preview the recording, then save and mark the key with a "custom" badge.
- **Playback:** a custom override, if present and decodable, takes precedence over the shipped file; the TTS fallback applies only if both are missing.
- **Reset:** per-key and "reset all" buttons delete overrides and restore defaults.
- **Persistence:** overrides survive reload and offline use; they never leave the device (§11).

## 9. Progressive Web App

- `manifest.webmanifest`: `name`/`short_name` "Counting Game", `display: "standalone"`, `start_url: "."`, `scope: "."`, `orientation: "any"`, `background_color` and `theme_color` `#000000`.
- Icons: **192 × 192 and 512 × 512 PNG, plus a maskable 512** (safe-zone padding), and `apple-touch-icon` (180 × 180) for iOS despite the Android-first priority.
- Service worker: cache-first for the app shell (HTML/CSS/JS/manifest/icons) and `audio/`; versioned cache name (`counting-game-v3`); on activation, drop old caches. After first load the app must run fully offline.
- Install prompt: use the browser's native "Add to Home screen" / `beforeinstallprompt` flow; no custom install button is required in v2. **[builder call: show a one-line "Add to home screen" hint on START only on the first visit.]**

## 10. Accessibility

- The dot area has an `aria-label` updated per round ("5 dots shown"). The ghost dot for 0 is `aria-hidden="true"`.
- A visually-hidden-but-present **caption/live region** announces every spoken message as text ("Correct! Four", "Try again", "star", "zero") and is also visible as a large caption line at the bottom of the dot area when captions are enabled (default **on** for 3–4-year-olds).
- Keys are real `<button>`s with visible focus rings and `aria-label`s ("1", "star", "hash").
- Respect `prefers-reduced-motion` (no scale/shake celebrations) and `prefers-contrast: more` (increase key stroke weight).
- Colour is never the only carrier of meaning: correct/wrong are also conveyed by sound, caption text, and motion.
- Keyboard users can tab through START/END controls; during PRESENTING, digits map directly (no tabbing needed).
- Sound can be muted independently of captions (§6.2).

## 11. Privacy / user data

- **No user data is collected** beyond what the static web server logs to serve the files (v1 requirement). No cookies, no analytics, no tracking pixels, no third-party requests.
- Device-only storage, and nothing else:
  - `localStorage`: last-used level, mute state, caption state, praise on/off (default off).
  - `IndexedDB`: custom audio overrides only (§8).
- No data ever leaves the device. This is stated on the START screen in one line ("No data leaves this device").

## 12. Technical structure

- **Stack:** vanilla HTML, CSS, JS (ES modules). No framework, no bundler, no build step. System font stack only.
- Suggested layout:
  ```
  index.html
  styles.css
  manifest.webmanifest
  sw.js
  icons/ (192, 512, maskable-512, apple-touch-icon)
  audio/<locale>/ (0–9.mp3/.ogg, star, hash, wrong, praise/, CREDITS.txt)
  js/
    main.js        — wiring, state machine (§7.1)
    placement.js   — §4.3 algorithm, pure and unit-testable
    rounds.js      — §7.2 target generation, pure and unit-testable
    audio.js       — §6 playback, unlock, fallback, custom overrides
    storage.js     — localStorage + IndexedDB wrappers (§8, §11)
  ```
- Non-functional targets: first paint < 2 s on a mid-range phone over 3G; first audio feedback < 300 ms after a press once preloaded; layout/placement recompute on resize in a single animation frame; 60 fps idle (no continuous animation loop — animate only during feedback/hint).
- Supported browsers: current Chrome/Edge/Firefox/Safari (Android + iOS), last two major versions.

## 13. Error handling

| Situation | Behaviour |
|-----------|-----------|
| Audio file 404 / decode error | Fall back to `SpeechSynthesis` for that key; keep playing the game. |
| `SpeechSynthesis` unavailable | Caption text only; game continues. |
| Custom override corrupt | Treat as absent; use shipped file, then TTS. |
| Placement exceeds attempts | Jittered-grid fallback (§4.3 step 2), then unjittered grid. |
| Resize / orientation change mid-round | Re-place same target (§4.4); no audio, no score change. |
| Rapid repeated presses | Ignored while LOCKED (§7.1); no queueing. |
| `IndexedDB` quota / write failure | Keep the recording in memory for the session; show a non-blocking notice in settings. |
| Offline on first load | App shell already cached by the service worker; if not, show a plain "Check your connection" message. |
| Unsupported browser (no Pointer Events) | Fall back to `click` handlers; game remains playable. |

## 14. Acceptance criteria

Given/When/Then. Each must pass in portrait and landscape, with mouse, touch, and physical keyboard.

1. **Correct press.** Given a round showing 4 dots with praise off (default), when 4 is pressed, then only "four" plays (no praise line), input locks during audio, dots celebrate, and a new round with a different target (≠ 4) appears within 1 s of the audio ending. Given praise on, then praise followed by "four" plays instead.
2. **Wrong press.** Given 4 dots, when 2 is pressed, then "Try again" plays, the same 4 dots remain, the score is unchanged, and input unlocks after the audio.
3. **Hint.** Given 4 dots, when three different wrong digits are pressed, then dots are highlighted one by one while "one, two, three, four" is spoken, after which the child can still answer with 4 and score.
4. **Star/hash.** Given any round, when `*` is pressed, then "star" is spoken and the next round appears with no score change; likewise `#` → "hash".
5. **Zero.** Given a 0-dot round in L2, when the field is shown, then a faint dashed ghost circle is visible; given a 0-dot round in L3 (most difficult level), then the field is empty with no ghost circle; when 0 is pressed, then "zero" plays (praise first only if enabled) and the round advances.
6. **Level ranges.** Given L1, then every target in an endless session is in 1–3; given L2, targets are in 0–5; given L3, targets are in 0–9. The first round of any session is target 1.
7. **No immediate repeat.** Given two consecutive rounds, then their targets are never equal.
8. **Endless play / session end.** Given 15 consecutive correct/`*`/`#` presses, then 15 new rounds appear and the END screen never appears automatically. Given `Esc` or ✕ after N rounds, then the END screen shows the first-try count out of N, a praise sound plays only if praise is enabled, and Play again (or `Enter`) starts a fresh endless session with the same level.
9. **Esc / exit.** Given a session in progress, when `Esc` or the exit button is pressed, then the END screen appears showing rounds completed so far.
10. **Placement invariants.** Given any target 1–9 on any viewport, then all dots are fully inside the dot area, pairwise centre distance ≥ 2r + r/2, and placement completes (fallback included) in under 50 ms.
11. **Resize.** Given a round in progress, when the window is rotated/resized, then the same target is re-placed in the new dot area and the round continues without audio or score change.
12. **Custom audio.** Given a parent records an override for "3", when 3 is pressed correctly, then the custom recording plays instead of `audio/<locale>/3.mp3`; after "reset all", the shipped file plays again.
13. **Offline.** Given the app has been loaded once, when it is reloaded with networking disabled, then the app shell, dots, pad, and audio all work.
14. **Privacy.** Given a full session, then no network requests occur after first load except the static asset fetches, and no cookies are set.

## 15. Implementation TODO checklist

### Phase 1 — Playable game (MVP)
- [ ] `index.html`, `styles.css`: portrait/landscape split (55/45, 60/40), safe areas, 48 px keys, system fonts.
- [ ] `js/placement.js` + unit tests: §4.2 invariants, §4.3 sampling → jittered-grid → grid fallback, radius from live size.
- [ ] `js/rounds.js` + unit tests: level ranges, first round = 1, no immediate repeat.
- [ ] `js/main.js`: state machine (§7.1), key handling (Pointer Events + physical keyboard), correct/wrong/`*`/`#`, endless sessions, END screen, `Esc`.
- [ ] `js/audio.js`: unlock on first interaction, sequential playback, input lock, `SpeechSynthesis` fallback, mute toggle.
- [ ] Ship `audio/0–9, star, hash, wrong, praise/*` (+ OGG) with `CREDITS.txt`; captions/live region for every spoken message.
- [ ] Zero special case: ghost circle + "zero" flow; hint mode after 3 misses.
- [ ] Verify acceptance criteria 1–9, 11 manually on a real phone (portrait + landscape).

### Phase 2 — Parent features
- [ ] Level-select START screen (L1 badge, last-used remembered, privacy line).
- [ ] Custom audio: 1.5 s hold gate, IndexedDB storage, import/preview/reset, custom badges (§8).
- [ ] Verify acceptance criteria 12 and 5 (zero in L2/L3).

### Phase 3 — PWA & accessibility
- [ ] `manifest.webmanifest`, icons (192/512/maskable/apple-touch-icon), `sw.js` cache-first + versioned cache.
- [ ] `aria-label`s, live region, captions default on, `prefers-reduced-motion` / `prefers-contrast` handling, visible focus.
- [ ] Verify acceptance criteria 10, 13, 14; offline reload test; keyboard-only playthrough.

### Phase 4 — Polish & release
- [ ] Performance pass: placement < 50 ms, first feedback < 300 ms after preload, no idle animation loop.
- [ ] E2E smoke test (Playwright or manual script) covering criteria 1–9, 13.
- [ ] README with how to run (static server), how to replace audio files, and how to add a language pack.
