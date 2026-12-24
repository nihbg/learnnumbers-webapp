# Counting Game for Kids

A no-data, offline, installable counting game for ages 3–4. Count the bright
dots on the black field, then press the matching key on the phone-style
keypad — every press is spoken aloud.

- **Spec:** `LearnNumbers-Spec.md` (v2)
- **Plan:** `docs/superpowers/plans/2026-12-24-counting-game.md`

## Run

Any static file server (the service worker needs `http://` or `https://`,
not `file://`):

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

On Android Chrome: menu → **Add to Home screen** (or **Install app**) for a
standalone icon. No account, no network needed after first load.

## Levels

- **Level 1** (recommended): count 1–3
- **Level 2:** count 0–5 (introduces zero)
- **Level 3:** count 0–9

Sessions are **endless by default** — play continues until `Esc` or the ✕
button ends the session and shows the first-try score. The first round is
always 1. A correct press
speaks the digit alone — the celebration animation is the success signal.
Praise lines ("Great!", "Yes!") are **off by default**; tap the 🎉 button in
the pad header to enable praise before the digit. Pressing `*` or `#`
speaks "star" / "hash" and moves to the next round without scoring. After
three wrong presses, dots are highlighted one by one while counting aloud.
`Esc` (or the ✕ button) ends a session early.

## Replace the voice (parent feature)

Press and hold the **⚙️** button in the pad header for 1.5 seconds, pick a
sound, and choose an audio file (max 2 MB). Recordings are stored only in
IndexedDB on the device — nothing is uploaded. "Reset all" restores the
shipped sounds. See `audio/CREDITS.txt` for the default voice's provenance.

## Replace audio files directly

Drop files into `audio/en/` or `audio/bg/` named exactly: `0.mp3` … `9.mp3`, `star.mp3`,
`hash.mp3`, `wrong.mp3` ("Try again"), and `audio/praise/{great,yes,well-done}.mp3`.
Regenerate the whole default set with:

```sh
pip3 install gTTS
python3 tools/generate-audio.py
python3 tools/generate-icons.py
```

A missing file falls back to the device's `SpeechSynthesis` voice.

## Languages

Eleven languages are built in: English, Bulgarian, Romanian, Serbian,
Croatian, Macedonian, Albanian, Turkish, Greek, Hebrew, and Ukrainian. Pick one on the start screen,
or tap the language button in the pad header to cycle mid-session.
The choice persists (`localStorage`); all spoken words, praise, captions, and
UI text come from `js/i18n.js`, and audio lives in `audio/<locale>/`.

## Add a language pack

Add an entry to `LOCALES` in `js/i18n.js`, a matching set in
`tools/generate-audio.py`, and add the locale to `sw.js` — no other code
changes are needed.

## Project layout

```
index.html, styles.css, manifest.webmanifest, sw.js
js/main.js        state machine, rendering, input
js/placement.js   pure dot placement (unit-tested)
js/rounds.js      pure target generation (unit-tested)
js/audio.js       playback, custom overrides, TTS fallback
js/storage.js     localStorage prefs + IndexedDB custom audio
test/             node --test suite
tools/            audio + icon generators
```

## Tests

```sh
node --test test/placement.test.js test/rounds.test.js
```
