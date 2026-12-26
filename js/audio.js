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

  // Play one file on the shared element. Waits for 'canplay' before
  // play(), and retries once (150 ms later) on ANY failure — AbortError,
  // NotAllowedError, media 'error', or canplay timeout. Only after the
  // retry also fails does it resolve false, so callers fall back to TTS.
  // Transient failures are routine on older Android Chrome; giving up on
  // the first one made the device TTS voice (often English reading
  // Turkish/Bulgarian text) sound like the wrong language.
  function playFile(src) {
    const el = ensureAudio();
    el.muted = muted;
    return attempt(1); // initial try + one retry on any failure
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
        const fail = () => {
          if (settled) return;
          settled = true;
          cleanup();
          if (retriesLeft > 0) {
            setTimeout(() => attempt(retriesLeft - 1).then(resolve), 150);
          } else {
            resolve(false);
          }
        };
        const onEnded = () => finish(true);
        const onError = () => fail();
        const onCanPlay = () => {
          el.removeEventListener('canplay', onCanPlay);
          el.play().catch(() => fail());
        };
        const timer = setTimeout(() => fail(), 5000);
        el.addEventListener('canplay', onCanPlay);
        el.addEventListener('ended', onEnded);
        el.addEventListener('error', onError);
        el.src = src;
        el.load();
      });
    }
  }

  // getVoices() is commonly empty until voices load asynchronously on
  // Android Chrome. Wait (up to 1 s) for 'voiceschanged' instead of
  // speaking immediately with no voice selected.
  function getVoicesAsync() {
    const initial = speechSynthesis.getVoices();
    if (initial.length) return Promise.resolve(initial);
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        speechSynthesis.removeEventListener?.('voiceschanged', onChanged);
        resolve(speechSynthesis.getVoices());
      }, 1000);
      const onChanged = () => {
        clearTimeout(timer);
        resolve(speechSynthesis.getVoices());
      };
      speechSynthesis.addEventListener?.('voiceschanged', onChanged);
    });
  }

  // Exact locale (tr-TR) first, then any voice of the same language.
  // Returns null when no voice matches — callers must NOT speak then:
  // an English voice reading Turkish text sounds like the wrong language.
  function pickVoice(voices, loc) {
    const exact = voices.find((v) => v.lang.toLowerCase() === loc.ttsLang.toLowerCase());
    if (exact) return exact;
    const sameLang = voices.filter((v) => v.lang.toLowerCase().startsWith(loc.code + '-'));
    return sameLang.find((v) => /child|female|zira|samantha/i.test(v.name)) ?? sameLang[0] ?? null;
  }

  async function speakTTS(text) {
    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
      return false;
    }
    const loc = getLocale(locale);
    const voice = pickVoice(await getVoicesAsync(), loc);
    if (!voice) return false; // caption only — never a wrong-language voice
    return new Promise((resolve) => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = loc.ttsLang;
      utterance.rate = 0.9;
      utterance.pitch = 1.1;
      utterance.voice = voice;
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
