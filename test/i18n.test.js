import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LOCALES, getLocale, SUPPORTED_LOCALES } from '../js/i18n.js';
import { fileForKey, fileForPraise } from '../js/audio.js';

test('supported locales are the eleven expected languages', () => {
  assert.deepEqual(SUPPORTED_LOCALES, ['en', 'bg', 'ro', 'sr', 'hr', 'mk', 'sq', 'tr', 'el', 'he', 'uk']);
});

test('both locales cover every audio key', () => {
  const keys = ['0','1','2','3','4','5','6','7','8','9','star','hash','wrong'];
  for (const code of SUPPORTED_LOCALES) {
    for (const key of keys) {
      assert.ok(LOCALES[code].words[key], `${code} missing word ${key}`);
    }
    for (const praise of ['great', 'yes', 'well-done']) {
      assert.ok(LOCALES[code].praise[praise], `${code} missing praise ${praise}`);
    }
  }
});

test('Bulgarian numbers and symbols', () => {
  assert.equal(LOCALES.bg.words[0], 'нула');
  assert.equal(LOCALES.bg.words[1], 'едно');
  assert.equal(LOCALES.bg.words[9], 'девет');
  assert.equal(LOCALES.bg.words.star, 'звезда');
  assert.equal(LOCALES.bg.words.hash, 'решетка');
  assert.equal(LOCALES.bg.ttsLang, 'bg-BG');
});

test('new language words spot-check', () => {
  assert.equal(LOCALES.ro.words[2], 'doi');
  assert.equal(LOCALES.sr.words[1], 'jedan');
  assert.equal(LOCALES.hr.words.star, 'zvijezda');
  assert.equal(LOCALES.mk.words[9], 'девет');
  assert.equal(LOCALES.sq.words[1], 'një');
  assert.equal(LOCALES.tr.words[0], 'sıfır');
  assert.equal(LOCALES.tr.ttsLang, 'tr-TR');
  assert.equal(LOCALES.el.words[1], 'ένα');
  assert.equal(LOCALES.el.words[9], 'εννέα');
  assert.equal(LOCALES.he.words[1], 'אחד');
  assert.equal(LOCALES.he.words[0], 'אפס');
  assert.equal(LOCALES.he.ttsLang, 'he-IL');
  assert.equal(LOCALES.uk.words[1], 'один');
  assert.equal(LOCALES.uk.words[0], 'нуль');
  assert.equal(LOCALES.uk.ttsLang, 'uk-UA');
});

test('every supported locale is complete (words, praise, UI)', () => {
  const en = LOCALES.en;
  for (const code of SUPPORTED_LOCALES) {
    const loc = LOCALES[code];
    assert.deepEqual(Object.keys(loc.words).sort(), Object.keys(en.words).sort(), `${code} words`);
    assert.deepEqual(Object.keys(loc.praise).sort(), Object.keys(en.praise).sort(), `${code} praise`);
    assert.deepEqual(Object.keys(loc.ui).sort(), Object.keys(en.ui).sort(), `${code} ui`);
    for (const value of Object.values(loc.words)) assert.ok(value, `${code} has an empty word`);
    for (const value of Object.values(loc.praise)) assert.ok(value, `${code} has an empty praise line`);
    assert.ok(loc.ttsLang, `${code} has no ttsLang`);
  }
});

test('unknown locale falls back to English', () => {
  assert.equal(getLocale('fr').code, 'en');
  assert.equal(getLocale('bg').code, 'bg');
});

test('audio file paths are per-locale', () => {
  assert.equal(fileForKey('3', 'bg'), 'audio/bg/3.mp3');
  assert.equal(fileForKey('3', 'en'), 'audio/en/3.mp3');
  assert.equal(fileForPraise('great', 'bg'), 'audio/bg/praise/great.mp3');
});
