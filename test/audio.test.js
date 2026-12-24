import { test } from 'node:test';
import assert from 'node:assert/strict';
import { audioKeyForPress, fileForKey, WORDS } from '../js/audio.js';

test('* and # map to spoken star and hash', () => {
  assert.equal(audioKeyForPress('*'), 'star');
  assert.equal(audioKeyForPress('#'), 'hash');
  assert.equal(WORDS[audioKeyForPress('*')], 'star');
  assert.equal(WORDS[audioKeyForPress('#')], 'hash');
  assert.equal(fileForKey(audioKeyForPress('*')), 'audio/en/star.mp3');
  assert.equal(fileForKey(audioKeyForPress('#')), 'audio/en/hash.mp3');
});

test('digits and other keys pass through unchanged', () => {
  for (const key of ['0', '1', '5', '9', 'wrong', 'star', 'hash']) {
    assert.equal(audioKeyForPress(key), key);
  }
});
