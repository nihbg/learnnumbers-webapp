// Audio playback (spec §6): pre-recorded files, custom overrides, TTS fallback.
// One shared <audio> element; sounds play sequentially, never overlapped.
// Language: audio/<locale>/, custom overrides keyed "<locale>:<key>".

import { getCustomAudio } from './storage.js';
import { getLocale } from './i18n.js';

export const PRAISE_NAMES = ['great', 'yes', 'well-done'];

/** Backwards-compatible English defaults (tests / external callers). */
export const DEFAULT_LOCALE = 'en';
export const WORDS = getLocale('en').words;

/** Press label -> audio key. `*`/`#` are spoken as "star"/"hash" (spec §7.4). */
export const PRESS_TO_AUDIO = Object.freeze({ '*': 'star', '#': 'hash' });

export function audioKeyForPress(key) {
  return PRESS_TO_AUDIO[key] ?? key;
}

export function fileForKey(key, locale = 'en') {
  return `audio/${locale}/${key}.mp3`;
}

export function fileForPraise(name, locale = 'en') {
  return `audio/${locale}/praise/${name}.mp3`;
}

export function customKeyFor(locale, key) {
  return `${locale}:${key}`;
}

export function createAudioPlayer({ onCaption = () => {} } = {}) {
  let audio = null;
  let unlocked = false;
  let muted = false;
  let locale = 'en';
  const blobUrls = new Map(); // "<locale>:<key>" -> object URL

  function ensureAudio() {
    if (!audio) {
      audio = new Audio();
      audio.preload = 'auto';
    }
    return audio;
  }

  /** Call on the first pointerdown/keydown (autoplay policy, spec §6.2). */
  function unlock() {
    if (unlocked) return;
    unlocked = true;
    ensureAudio();
    // No play() attempt here: playing with no src leaves the element in an
    // error state and races the first real play() into an AbortError.
    preload();
  }

  function preload() {
    for (const key of ['0','1','2','3','4','5','6','7','8','9','star','hash','wrong']) {
      const a = new Audio();
      a.preload = 'auto';
      a.src = fileForKey(key, locale);
    }
  }

  async function resolveSrc(key) {
    const ck = customKeyFor(locale, key);
    const custom = await getCustomAudio(ck);
    if (custom && custom instanceof Blob) {
      let url = blobUrls.get(ck);
      if (!url) {
        url = URL.createObjectURL(custom);
        blobUrls.set(ck, url);
      }
      return url;
    }
    return fileForKey(key, locale);
  }

  // Play one file on the shared element. Only a genuine load failure
  // (media 'error' event or NotSupportedError) resolves false, so callers
  // fall back to TTS. Transient AbortError (play() interrupted by a
  // load()/src change) is retried once instead — on some Android Chrome
  // versions this happens routinely and must not trigger the TTS fallback,
  // whose poor bg/ro voices sound like the wrong language.
  function playFile(src) {
    const el = ensureAudio();
    el.muted = muted;
    return attempt(1); // initial try + one retry on AbortError
    function attempt(retriesLeft) {
      return new Promise((resolve) => {
        let settled = false;
        const cleanup = () => {
          clearTimeout(timer);
          el.removeEventListener('canplay', onCanPlay);
          el.removeEventListener('ended', onEnded);
          el.removeEventListener('error', onError);
        };
        const finish = (ok) => { if (!settled) { settled = true; cleanup(); resolve(ok); } };
        const onEnded = () => finish(true);
        const onError = () => finish(false);
        const onCanPlay = () => {
          el.removeEventListener('canplay', onCanPlay);
          el.play().catch((e) => {
            if (e && e.name === 'AbortError' && retriesLeft > 0) {
              // Interrupted by a load()/src change: retry once from scratch.
              cleanup();
              attempt(retriesLeft - 1).then(resolve);
            } else {
              finish(false);
            }
          });
        };
        const timer = setTimeout(() => finish(false), 5000);
        el.addEventListener('canplay', onCanPlay);
        el.addEventListener('ended', onEnded);
        el.addEventListener('error', onError);
        el.src = src;
        el.load();
      });
    }
  }

  function speakTTS(text) {
    return new Promise((resolve) => {
      if (!('speechSynthesis' in window)) { resolve(false); return; }
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = getLocale(locale).ttsLang;
      utterance.rate = 0.9;
      utterance.pitch = 1.1;
      const voices = speechSynthesis.getVoices();
      const prefix = getLocale(locale).code;
      const preferred = voices.find(
        (v) => v.lang.toLowerCase().startsWith(prefix) &&
          /child|female|zira|samantha/i.test(v.name),
      ) ?? voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
      if (preferred) utterance.voice = preferred;
      utterance.onend = () => resolve(true);
      utterance.onerror = () => resolve(false);
      speechSynthesis.speak(utterance);
    });
  }

  /** Speak a key (digit, star, hash, wrong). Resolves when playback ends. */
  async function playKey(key) {
    const audioKey = audioKeyForPress(key);
    const text = getLocale(locale).words[audioKey];
    if (text === undefined) return;
    onCaption(text);
    if (muted) return;
    const ok = await playFile(await resolveSrc(audioKey));
    if (!ok) await speakTTS(text);
  }

  /** Speak a random praise line (spec §6.1). */
  async function playPraise() {
    const name = PRAISE_NAMES[Math.floor(Math.random() * PRAISE_NAMES.length)];
    const text = getLocale(locale).praise[name];
    onCaption(text);
    if (muted) return;
    const ok = await playFile(fileForPraise(name, locale));
    if (!ok) await speakTTS(text);
  }

  /** Play several keys in order (e.g. praise, then the digit — only when praise is enabled). */
  async function playSequence(steps) {
    for (const step of steps) {
      if (step === 'praise') await playPraise();
      else await playKey(step);
    }
  }

  return {
    unlock,
    playKey,
    playPraise,
    playSequence,
    setLocale(code) {
      locale = getLocale(code).code;
      if (unlocked) preload();
    },
    getLocale: () => locale,
    setMuted(value) { muted = Boolean(value); if (audio) audio.muted = muted; },
    isMuted() { return muted; },
  };
}
