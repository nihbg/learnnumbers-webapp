import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAudioPlayer } from '../js/audio.js';

// Fake <audio> element with scripted behaviour. `script` decides what
// play() does on each call: 'ok', 'abort', 'not-supported'.
class FakeAudio {
  static instances = [];
  constructor() {
    this.listeners = {};
    this.playCalls = 0;
    this.src = '';
    this.muted = false;
    this.preload = '';
    this.script = FakeAudio.nextScript ?? ['ok'];
    FakeAudio.instances.push(this);
  }
  addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); }
  removeEventListener(type, fn) {
    this.listeners[type] = (this.listeners[type] ?? []).filter((f) => f !== fn);
  }
  fire(type) { (this.listeners[type] ?? []).slice().forEach((f) => f()); }
  load() { setTimeout(() => this.fire('canplay'), 0); }
  play() {
    this.playCalls += 1;
    const action = this.script[Math.min(this.playCalls - 1, this.script.length - 1)];
    if (action === 'abort') return Promise.reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
    if (action === 'not-supported') return Promise.reject(Object.assign(new Error('bad'), { name: 'NotSupportedError' }));
    setTimeout(() => this.fire('ended'), 0);
    return Promise.resolve();
  }
}

function setup(script = ['ok']) {
  FakeAudio.instances = [];
  FakeAudio.nextScript = script;
  globalThis.Audio = FakeAudio;
  const ttsCalls = [];
  globalThis.speechSynthesis = {
    speak: (u) => { ttsCalls.push(u.text); u.onend?.(); },
    getVoices: () => [{ lang: 'en-US', name: 'English Voice' }],
  };
  globalThis.window = { speechSynthesis: globalThis.speechSynthesis };
  globalThis.SpeechSynthesisUtterance = class {
    constructor(text) { this.text = text; }
  };
  const captions = [];
  const player = createAudioPlayer({ onCaption: (t) => captions.push(t) });
  return { player, ttsCalls, captions, el: () => FakeAudio.instances[0] };
}

test('normal play resolves without TTS fallback', async () => {
  const { player, ttsCalls, el } = setup(['ok']);
  await player.playKey('1');
  assert.equal(el().src, 'audio/en/1.mp3');
  assert.deepEqual(ttsCalls, []);
});

test('AbortError (interrupted by src change) retries once instead of falling back to TTS', async () => {
  const { player, ttsCalls, el } = setup(['abort', 'ok']);
  await player.playKey('1');
  assert.equal(el().playCalls, 2, 'expected one retry');
  assert.deepEqual(ttsCalls, [], 'TTS must not fire for a transient abort');
});

test('NotSupportedError falls back to TTS with the spoken word', async () => {
  const { player, ttsCalls } = setup(['not-supported']);
  await player.playKey('1');
  assert.deepEqual(ttsCalls, ['one']);
});

test('media error event falls back to TTS', async () => {
  const { player, ttsCalls, el } = setup(['ok']);
  const origLoad = FakeAudio.prototype.load;
  FakeAudio.prototype.load = function () { setTimeout(() => this.fire('error'), 0); };
  try {
    await player.playKey('1');
  } finally {
    FakeAudio.prototype.load = origLoad;
  }
  assert.deepEqual(ttsCalls, ['one']);
});

test('Bulgarian and Romanian use their own audio directories and words', async () => {
  const { player, ttsCalls, el } = setup(['not-supported']);
  globalThis.speechSynthesis.getVoices = () => [
    { lang: 'en-US', name: 'English Voice' },
    { lang: 'bg-BG', name: 'Bulgarian Voice' },
    { lang: 'ro-RO', name: 'Romanian Voice' },
  ];
  player.setLocale('bg');
  await player.playKey('1');
  assert.deepEqual(ttsCalls, ['едно']);
  ttsCalls.length = 0;
  player.setLocale('ro');
  await player.playKey('1');
  assert.deepEqual(ttsCalls, ['unu']);
  assert.equal(el().src, 'audio/ro/1.mp3');
});

test('star/hash presses speak star/hash, not the raw symbols', async () => {
  const { player, ttsCalls, el } = setup(['not-supported']);
  await player.playKey('*');
  await player.playKey('#');
  assert.deepEqual(ttsCalls, ['star', 'hash']);
  assert.equal(el().src, 'audio/en/hash.mp3');
});

test('any transient play failure retries once instead of falling back to TTS', async () => {
  const { player, ttsCalls, el } = setup(['not-supported', 'ok']);
  await player.playKey('1');
  assert.equal(el().playCalls, 2, 'expected one retry');
  assert.deepEqual(ttsCalls, []);
});

test('media error on first load retries and can still succeed', async () => {
  const { player, ttsCalls, el } = setup(['ok']);
  const origLoad = FakeAudio.prototype.load;
  let loads = 0;
  FakeAudio.prototype.load = function () {
    loads += 1;
    if (loads === 1) setTimeout(() => this.fire('error'), 0);
    else setTimeout(() => this.fire('canplay'), 0);
  };
  try {
    await player.playKey('1');
  } finally {
    FakeAudio.prototype.load = origLoad;
  }
  assert.equal(loads, 2, 'expected a second load attempt');
  assert.deepEqual(ttsCalls, []);
});

// --- TTS voice selection ---

function setupTTS({ initialVoices = [], voicesOnChanged = null } = {}) {
  FakeAudio.instances = [];
  FakeAudio.nextScript = ['not-supported']; // force TTS fallback on every press
  globalThis.Audio = FakeAudio;
  globalThis.SpeechSynthesisUtterance = class {
    constructor(text) { this.text = text; }
  };
  const ttsCalls = [];
  let voices = initialVoices;
  let changedListener = null;
  globalThis.speechSynthesis = {
    speak: (u) => { ttsCalls.push(u); u.onend?.(); },
    getVoices: () => voices,
    addEventListener: (type, fn) => { if (type === 'voiceschanged') changedListener = fn; },
    removeEventListener: () => { changedListener = null; },
  };
  globalThis.window = { speechSynthesis: globalThis.speechSynthesis };
  const player = createAudioPlayer({});
  return {
    player, ttsCalls,
    deliverVoices: (list) => { voices = list; changedListener?.(); },
  };
}

test('TTS waits for voiceschanged when the voice list starts empty', async () => {
  const { player, ttsCalls, deliverVoices } = setupTTS({ initialVoices: [] });
  player.setLocale('tr');
  const pending = player.playKey('1');
  setTimeout(() => deliverVoices([{ lang: 'tr-TR', name: 'Turkish Voice' }]), 20);
  await pending;
  assert.equal(ttsCalls.length, 1);
  assert.equal(ttsCalls[0].text, 'bir');
  assert.equal(ttsCalls[0].voice.name, 'Turkish Voice');
});

test('TTS never speaks with a voice of the wrong language', async () => {
  const { player, ttsCalls } = setupTTS({
    initialVoices: [{ lang: 'en-US', name: 'English Voice' }],
  });
  player.setLocale('tr');
  await player.playKey('1');
  assert.deepEqual(ttsCalls, [], 'caption only: an English voice reading Turkish is worse than silence');
});

test('TTS picks an exact-language voice over a same-language-prefix one', async () => {
  const { player, ttsCalls } = setupTTS({
    initialVoices: [
      { lang: 'tr', name: 'Generic Turkish' },
      { lang: 'tr-TR', name: 'Turkish Turkey' },
    ],
  });
  player.setLocale('tr');
  await player.playKey('1');
  assert.equal(ttsCalls[0].voice.name, 'Turkish Turkey');
});
