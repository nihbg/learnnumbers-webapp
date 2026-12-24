// Device-only storage (spec §11): localStorage prefs + IndexedDB custom audio.

const PREF_KEYS = { level: 'cg:level', muted: 'cg:muted', captions: 'cg:captions', praise: 'cg:praise', lang: 'cg:lang' };

export function getPref(name, fallback) {
  try {
    const raw = localStorage.getItem(PREF_KEYS[name]);
    if (raw === null) return fallback;
    return raw === 'true' ? true : raw === 'false' ? false : raw;
  } catch {
    return fallback;
  }
}

export function setPref(name, value) {
  try {
    localStorage.setItem(PREF_KEYS[name], String(value));
  } catch {
    /* private mode / quota: prefs are non-essential */
  }
}

const DB_NAME = 'learnnumbers';
const STORE = 'customAudio';
let dbPromise = null;

function openDb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) {
          req.result.createObjectStore(STORE, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function tx(mode, run) {
  return openDb().then((db) => {
    const request = run(db.transaction(STORE, mode).objectStore(STORE));
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  });
}

export const MAX_CUSTOM_AUDIO_BYTES = 2 * 1024 * 1024;

export function getCustomAudio(key) {
  return tx('readonly', (store) => store.get(key)).catch(() => undefined);
}

export function setCustomAudio(key, blob) {
  return tx('readwrite', (store) => store.put({ key, blob })).catch(() => undefined);
}

export function deleteCustomAudio(key) {
  return tx('readwrite', (store) => store.delete(key)).catch(() => undefined);
}

export function clearCustomAudio() {
  return tx('readwrite', (store) => store.clear()).catch(() => undefined);
}

export async function listCustomKeys() {
  try {
    const rows = await tx('readonly', (store) => store.getAll());
    return rows.map((row) => row.key);
  } catch {
    return [];
  }
}
