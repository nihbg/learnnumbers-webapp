// Counting Game — wiring + state machine (spec §7.1).
import { placeDots } from './placement.js';
import { LEVEL_RANGES, nextTarget } from './rounds.js';
import { createAudioPlayer, customKeyFor } from './audio.js';
import { getLocale, SUPPORTED_LOCALES } from './i18n.js';
import {
  getPref, setPref, getCustomAudio, setCustomAudio,
  deleteCustomAudio, clearCustomAudio, listCustomKeys, MAX_CUSTOM_AUDIO_BYTES,
} from './storage.js';

const $ = (sel) => document.querySelector(sel);
const dotArea = $('#dot-area');
const svg = $('#dot-svg');
const captionEl = $('#caption');
const startScreen = $('#start-screen');
const endScreen = $('#end-screen');
const settingsPanel = $('#settings-panel');
const levelBadge = $('#level-badge');
const roundBadge = $('#round-badge');
const langBtn = $('#lang-btn');
const muteBtn = $('#mute-btn');
const captionBtn = $('#caption-btn');
const praiseBtn = $('#praise-btn');
const parentBtn = $('#parent-btn');
const exitBtn = $('#exit-btn');

const state = {
  mode: 'start', // 'start' | 'presenting' | 'locked' | 'end'
  level: 1,
  target: null,
  previousTarget: null,
  round: 0, // completed rounds
  firstTryScore: 0,
  attempts: 0,
  dots: [],
};

let captionsOn = getPref('captions', true) !== false;
let muted = getPref('muted', false) === true;
let lang = SUPPORTED_LOCALES.includes(getPref('lang', 'en')) ? getPref('lang', 'en') : 'en';
const ui = () => getLocale(lang).ui;
// Praise is off by default — always. The digit name is the stimulus; the 🎉
// toggle adds a praise line before the digit (and at the end screen) for the
// current session only, and every new session starts with praise off again.
let praiseOn = false;
let unlocked = false;

const audio = createAudioPlayer({
  onCaption: (text) => {
    if (captionsOn) captionEl.textContent = text;
    else captionEl.textContent = '';
  },
});
audio.setMuted(muted);
audio.setLocale(lang);

function rebuildCustomSelect() {
  const select = $('#custom-key');
  const previous = select.value;
  const words = getLocale(lang).words;
  const entries = [
    ...Object.keys(words).filter((k) => /^\d$/.test(k)).map((k) => [k, `${k} — ${words[k]}`]),
    ['star', `* — ${words.star}`],
    ['hash', `# — ${words.hash}`],
    ['wrong', ui().wrongOption],
  ];
  select.innerHTML = '';
  for (const [value, label] of entries) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    select.appendChild(option);
  }
  if (entries.some(([v]) => v === previous)) select.value = previous;
}

function applyLanguage(code) {
  lang = getLocale(code).code;
  setPref('lang', lang);
  audio.setLocale(lang);
  document.documentElement.lang = lang;
  langBtn.textContent = getLocale(lang).shortLabel;
  document.querySelectorAll('.lang-btn').forEach((b) =>
    b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const value = ui()[el.dataset.i18n];
    if (typeof value === 'string') el.textContent = value;
  });
  document.querySelectorAll('[data-i18n-level]').forEach((el) => {
    el.textContent = ui().levelName(Number(el.dataset.i18nLevel));
  });
  muteBtn.setAttribute('aria-label', ui().mute);
  captionBtn.setAttribute('aria-label', ui().captions);
  praiseBtn.setAttribute('aria-label', ui().praise);
  parentBtn.setAttribute('aria-label', ui().parent);
  exitBtn.setAttribute('aria-label', ui().exit);
  svg.setAttribute('aria-label', ui().dotField);
  $('#keypad').setAttribute('aria-label', ui().keypad);
  rebuildCustomSelect();
  updateBadges();
}

function unlockOnce() {
  if (unlocked) return;
  unlocked = true;
  audio.unlock();
  if ('vibrate' in navigator) { /* haptics handled per press */ }
}
window.addEventListener('pointerdown', unlockOnce, { once: false });
window.addEventListener('keydown', unlockOnce, { once: false });

// ---------- Rendering ----------
function syncSvgSize() {
  const w = dotArea.clientWidth;
  const h = dotArea.clientHeight;
  if (w > 0 && h > 0) svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  return { w, h };
}

function renderDots() {
  const { w, h } = syncSvgSize();
  if (w <= 0) return;
  while (svg.firstChild) svg.removeChild(svg.firstChild);
  const NS = 'http://www.w3.org/2000/svg';
  if (state.target === 0) {
    // Ghost circle (faint dashed outline) only on L2, where zero is
    // introduced. On the most difficult level (L3) the tip is removed:
    // a 0 round is a plain empty black field.
    if (state.level === 2) {
      const ghost = document.createElementNS(NS, 'circle');
      ghost.setAttribute('cx', w / 2);
      ghost.setAttribute('cy', h / 2);
      ghost.setAttribute('r', Math.min(w, h) / 10);
      ghost.setAttribute('class', 'ghost');
      ghost.setAttribute('aria-hidden', 'true');
      svg.appendChild(ghost);
    }
    svg.setAttribute('aria-label', ui().noDots);
    return;
  }
  state.dots = placeDots(state.target, w, h);
  for (const d of state.dots) {
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('cx', d.x);
    c.setAttribute('cy', d.y);
    c.setAttribute('r', d.r);
    c.setAttribute('class', 'dot');
    c.setAttribute('fill', `hsl(${d.hue} 85% 62%)`);
    c.setAttribute('stroke', `hsl(${d.hue} 85% 42%)`);
    c.setAttribute('stroke-width', '2');
    svg.appendChild(c);
    d.element = c;
  }
  svg.setAttribute('aria-label', ui().dotsShown(state.target));
}

function updateBadges() {
  levelBadge.textContent = state.mode === 'start' ? '' : ui().levelBadge(state.level, LEVEL_RANGES[state.level][0], LEVEL_RANGES[state.level][1]);
  roundBadge.textContent =
    state.mode === 'presenting' || state.mode === 'locked'
      ? ui().roundBadge(state.round + 1) // endless: no "of N"
      : '';
}

function setMode(mode) {
  state.mode = mode;
  updateBadges();
}

// ---------- Round flow ----------
function beginRound(target) {
  state.target = target;
  state.attempts = 0;
  renderDots();
  setMode('presenting');
  captionEl.textContent = captionsOn ? ui().howMany : '';
}

function nextRound() {
  // Endless by default: never auto-end. Only Esc / exit button ends a session.
  const isFirst = state.round === 0;
  const target = nextTarget(state.level, state.previousTarget, isFirst);
  state.previousTarget = target;
  beginRound(target);
}

function startSession(level) {
  state.level = level;
  setPref('level', level);
  praiseOn = false; // praise never carries over: off by default, every session
  setPref('praise', false);
  refreshToggles();
  state.round = 0;
  state.firstTryScore = 0;
  state.previousTarget = null;
  startScreen.hidden = true;
  endScreen.hidden = true;
  settingsPanel.hidden = true;
  // First round is always target 1 (spec §7.2); use nextRound so the
  // previous-target bookkeeping stays in one place.
  state.target = null;
  nextRound();
}

function endSession() {
  setMode('end');
  $('#end-summary').textContent = ui().endSummary(state.firstTryScore, state.round);
  endScreen.hidden = false;
  if (praiseOn) audio.playPraise();
}

async function advanceAfterFeedback() {
  await new Promise((r) => setTimeout(r, 300));
  if (state.mode === 'end') return; // Esc pressed while audio was playing
  state.round += 1;
  nextRound();
}

// ---------- Press handling (spec §7.4) ----------
async function handlePress(key) {
  if (state.mode !== 'presenting') return; // LOCKED swallows everything
  if ('vibrate' in navigator) navigator.vibrate(10);
  const btn = document.querySelector(`.key[data-key="${key}"]`);
  btn?.classList.add('pressed');
  setTimeout(() => btn?.classList.remove('pressed'), 150);

  if (key === '*' || key === '#') {
    setMode('locked');
    await audio.playKey(key);
    await advanceAfterFeedback();
    return;
  }
  const digit = Number(key);
  if (digit === state.target) {
    setMode('locked');
    if (state.attempts === 0) state.firstTryScore += 1;
    dotArea.classList.add('celebrate');
    // Default: speak the digit alone — praise before it buries the number
    // being taught. When praise is enabled, praise first, then the digit.
    if (praiseOn) await audio.playSequence(['praise', key]);
    else await audio.playKey(key);
    dotArea.classList.remove('celebrate');
    await advanceAfterFeedback();
  } else {
    state.attempts += 1;
    btn?.classList.add('wrong-flash');
    setTimeout(() => btn?.classList.remove('wrong-flash'), 320);
    await audio.playKey('wrong');
    if (state.attempts >= 3 && state.target > 0) {
      await runHint();
    }
  }
}

async function runHint() {
  // Highlight dots one by one, speaking 1..target (spec §7.5).
  setMode('locked');
  for (let n = 1; n <= state.target; n++) {
    const el = state.dots[n - 1]?.element;
    el?.classList.add('highlighted');
    await audio.playKey(String(n));
    await new Promise((r) => setTimeout(r, 400));
    el?.classList.remove('highlighted');
  }
  state.attempts = 0;
  setMode('presenting');
}

function endEarly() {
  if (state.mode !== 'presenting' && state.mode !== 'locked') return;
  state.round += 1; // count current round as played
  endSession();
}

// ---------- Input ----------
let lastPointerPress = 0;
function bindKeyButton(btn) {
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    lastPointerPress = Date.now();
    handlePress(btn.dataset.key);
  });
  // Keyboard activation of a focused button fires click, not pointerdown.
  btn.addEventListener('click', () => {
    if (Date.now() - lastPointerPress < 200) return; // already handled
    handlePress(btn.dataset.key);
  });
}
document.querySelectorAll('.key').forEach(bindKeyButton);

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.key === 'Escape') { endEarly(); return; }
  if (e.key === 'Enter' && state.mode === 'end') {
    startSession(state.level);
    return;
  }
  if (/^[0-9*#]$/.test(e.key)) handlePress(e.key);
});

// Resize / orientation: re-place the same target (spec §4.4).
let resizeTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (state.mode === 'presenting' || state.mode === 'locked') renderDots();
  }, 150);
});
if ('ResizeObserver' in window) {
  new ResizeObserver(() => {
    if (state.mode === 'presenting') renderDots();
  }).observe(dotArea);
}

// ---------- START / END ----------
document.querySelectorAll('.level-btn').forEach((btn) => {
  btn.addEventListener('click', () => startSession(Number(btn.dataset.level)));
});
$('#play-again-btn').addEventListener('click', () => startSession(state.level));
$('#end-home-btn').addEventListener('click', () => {
  endScreen.hidden = true;
  startScreen.hidden = false;
  setMode('start');
});
exitBtn.addEventListener('click', endEarly);

// ---------- Mute / captions ----------
function refreshToggles() {
  muteBtn.textContent = muted ? '🔇' : '🔊';
  muteBtn.setAttribute('aria-pressed', String(muted));
  captionBtn.setAttribute('aria-pressed', String(captionsOn));
  praiseBtn.setAttribute('aria-pressed', String(praiseOn));
  if (!captionsOn) captionEl.textContent = '';
}
muteBtn.addEventListener('click', () => {
  muted = !muted;
  setPref('muted', muted);
  audio.setMuted(muted);
  refreshToggles();
});
captionBtn.addEventListener('click', () => {
  captionsOn = !captionsOn;
  setPref('captions', captionsOn);
  refreshToggles();
});
praiseBtn.addEventListener('click', () => {
  praiseOn = !praiseOn;
  setPref('praise', praiseOn);
  refreshToggles();
});
refreshToggles();

// ---------- Parent settings (spec §8) ----------
let holdTimer = null;
parentBtn.addEventListener('pointerdown', () => {
  holdTimer = setTimeout(() => { settingsPanel.hidden = false; refreshCustomList(); }, 1500);
});
for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) {
  parentBtn.addEventListener(ev, () => clearTimeout(holdTimer));
}
$('#settings-close-btn').addEventListener('click', () => { settingsPanel.hidden = true; });

async function refreshCustomList() {
  const keys = await listCustomKeys();
  $('#custom-list').textContent = keys.length
    ? ui().customSounds(keys)
    : ui().noCustom;
}

$('#custom-file').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  const status = $('#settings-status');
  if (!file) return;
  if (!file.type.startsWith('audio/')) { status.textContent = ui().chooseAudio; return; }
  if (file.size > MAX_CUSTOM_AUDIO_BYTES) { status.textContent = ui().tooBig; return; }
  await setCustomAudio(customKeyFor(lang, $('#custom-key').value), file);
  status.textContent = ui().saved($('#custom-key').value);
  refreshCustomList();
});

$('#preview-btn').addEventListener('click', () => audio.playKey($('#custom-key').value));
$('#reset-key-btn').addEventListener('click', async () => {
  await deleteCustomAudio(customKeyFor(lang, $('#custom-key').value));
  $('#settings-status').textContent = ui().resetKey;
  refreshCustomList();
});
$('#reset-all-btn').addEventListener('click', async () => {
  await clearCustomAudio();
  $('#settings-status').textContent = ui().resetAllDone;
  refreshCustomList();
});

// ---------- Language ----------
document.querySelectorAll('.lang-btn').forEach((btn) => {
  btn.addEventListener('click', () => applyLanguage(btn.dataset.lang));
});
langBtn.addEventListener('click', () => {
  const next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(lang) + 1) % SUPPORTED_LOCALES.length];
  applyLanguage(next);
});

// ---------- Boot ----------
applyLanguage(lang);
const lastLevel = Number(getPref('level', 1));
if ([1, 2, 3].includes(lastLevel)) {
  document.querySelector(`.level-btn[data-level="${lastLevel}"]`)?.classList.add('selected');
}
setMode('start');
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
