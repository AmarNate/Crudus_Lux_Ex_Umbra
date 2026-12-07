/* The piece lives on the phone, inside the app it was drawn in (IndexedDB), and saves as he draws. */

const DB_NAME = 'crudus-lux', STORE = 'pieces', KEY = 'current';

let conn = null;
function open() {
  if (conn) return Promise.resolve(conn);
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => { conn = r.result; conn.onclose = () => { conn = null; }; conn.onversionchange = () => { conn.close(); conn = null; }; res(conn); };
    r.onerror = () => rej(r.error);
  });
}

async function tx(mode, fn) {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, mode);
    const out = fn(t.objectStore(STORE));
    t.oncomplete = () => res(out && out.result);
    t.onerror = () => rej(t.error);
    if (t.commit && mode === 'readwrite') { try { t.commit(); } catch (e) { /* already committing */ } }
  });
}

/* throws when the store exists but cannot be read, so a real piece is never mistaken for an empty one */
export async function loadPiece() {
  return tx('readonly', s => s.get(KEY));
}

export async function savePiece(piece) {
  return tx('readwrite', s => s.put(piece, KEY));
}

export async function askToKeep() {
  /* asks the browser to keep this app's storage; home-screen apps usually get it */
  try { return navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; } catch (e) { return false; }
}

/* small settings (tone, feedback notes) live beside the piece */
export function getSetting(k, d) {
  try { const v = localStorage.getItem('cl.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; }
}
export function setSetting(k, v) {
  try { localStorage.setItem('cl.' + k, JSON.stringify(v)); } catch (e) { /* private mode: lives for the session only */ }
}
