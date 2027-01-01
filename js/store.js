/* The piece lives on the phone, inside the app it was drawn in (IndexedDB), and saves as he draws.

   What is kept, one record each (α0.4.4):
   - current: the whole piece, with the stamp of the save that wrote it
   - tail: only the lines drawn since that whole save, for sketching without a rest (a small, quick save)
   - rev: the stamp of the newest save, whole or tail. A tab knows the stamp it last saw, so an old tab can tell that
     another one has saved since
   - seal: what the last whole save looked like. An app from before α0.4.4 saves without touching it, so its save is seen
   - photo: the photo he draws over (α1.1)
   - aside-…: the original of a piece that could not be read in full (the newest three)

   A full disk ends a write with "abort", not "error": both are listened for. */

const DB_NAME = 'crudus-lux', STORE = 'pieces', KEY = 'current', TAIL = 'tail', REV = 'rev', SEAL = 'seal', LAST = 'cl.rev';

/* another tab saved since this one looked: nothing was written */
export class Newer extends Error {}

/* one line, told apart from every other: its seed, or for a layer step the layer it is about */
export function key(op) {
  return op.k === 'stroke' ? 's' + op.seed + '.' + (op.pts || []).length : op.k + (op.layer || {}).id;
}
/* what a kept piece looks like, short */
function markOf(p) {
  const ops = p.ops || [], last = ops[ops.length - 1];
  return [ops.length, last ? key(last) : '', (p.layers || []).map(L => L.id + (L.visible ? 'v' : 'h')).join('.')].join('|');
}

let conn = null;
function open() {
  if (conn) return Promise.resolve(conn);
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => {
      conn = r.result;
      conn.onclose = () => {
        conn = null;
      };
      conn.onversionchange = () => {
        conn.close();
        conn = null;
      };
      res(conn);
    };
    r.onerror = () => rej(r.error);
  });
}

/* one transaction; fn may set out.value, or out.stop to call the whole thing off */
async function tx(mode, fn) {
  let t;
  try {
    t = (await open()).transaction(STORE, mode);
  } catch (e) {
    if (!conn || e.name !== 'InvalidStateError') throw e;
    conn = null;                              /* the connection died while the app slept: a new one, once */
    t = (await open()).transaction(STORE, mode);
  }
  return new Promise((res, rej) => {
    const out = {};
    fn(t.objectStore(STORE), out, t);
    const failed = () => rej(out.stop || t.error || new Error('the save was cut short'));
    t.oncomplete = () => res(out.value);
    t.onerror = failed;
    t.onabort = failed;
  });
}

/* a stamp no other save has */
const tab = crypto.getRandomValues(new Uint32Array(1))[0].toString(36);   /* its own dice: the pens' stay in step */
let count = 0;
const stamp = () => `${Date.now().toString(36)}.${tab}.${++count}`;

/* the newest stamp, also where every tab can read it at once (localStorage) */
function tell(rev) {
  try {
    localStorage.setItem(LAST, rev);
  } catch (e) { /* no small settings here: the check inside the save still holds */ }
}
export function newestKnown() {
  try {
    return localStorage.getItem(LAST);
  } catch (e) {
    return null;
  }
}

/* the kept piece, with its tail put back on, and the stamp it stands at. Throws when the store cannot be read, so a real
   piece is never mistaken for an empty one. foreign: an app from before α0.4.4 saved since; it could not see the tail, so
   its lines and the tail's are both there */
export async function loadPiece() {
  const got = await tx('readonly', (s, out) => {
    out.value = {};
    for (const k of [KEY, TAIL, REV, SEAL]) {
      const q = s.get(k);
      q.onsuccess = () => {
        out.value[k] = q.result;
      };
    }
  });
  const rev = got[REV] || '', whole = got[KEY], tail = got[TAIL], seal = got[SEAL];
  const foreign = !!(whole && seal && (whole.rev !== seal.rev || markOf(whole) !== seal.mark));
  if (whole && whole.rev && tail && tail.on === whole.rev && Array.isArray(whole.ops)) {
    if (foreign) addTail(whole, tail);
    else Object.assign(whole, tail.state, { ops: whole.ops.slice(0, tail.from).concat(tail.ops), redo: [] });
  }
  tell(rev);
  return { piece: whole, rev, foreign };
}
function addTail(whole, tail) {
  const there = new Set(whole.ops.map(key)), layers = new Set(whole.layers.map(L => L.id));
  whole.ops = whole.ops.concat(tail.ops.filter(op => !there.has(key(op))));
  whole.layers = whole.layers.concat(tail.state.layers.filter(L => !layers.has(L.id)));
  whole.nextId = Math.max(whole.nextId || 1, tail.state.nextId || 1);
  whole.redo = [];
}

/* writes records if the newest stamp is still the one this tab knows; gives back the new stamp */
async function write(known, records, quick) {
  const rev = stamp();
  const put = s => {
    for (const [k, v] of records(rev)) {
      if (v === null) s.delete(k);
      else s.put(v, k);
    }
    s.put(rev, REV);
  };
  await tx('readwrite', (s, out, t) => {
    if (quick) {
      put(s);
      if (t.commit) t.commit();
      return;
    }
    const q = s.get(REV);
    q.onsuccess = () => {
      if ((q.result || '') === known) {
        put(s);
        return;
      }
      out.stop = new Newer('another tab saved since');
      t.abort();
    };
  });
  tell(rev);
  return rev;
}

/* the whole piece. leaving: the app is being put away, so there is no time to read first; the stamp every tab shares is
   looked at instead */
export function savePiece(piece, known, leaving) {
  const quick = leaving && newestKnown() === known;
  return write(known, rev => [[KEY, Object.assign({}, piece, { rev })], [TAIL, null], [SEAL, { rev, mark: markOf(piece) }]], quick);
}

/* only the lines since the last whole save (on: that save's stamp, from: how many lines it holds) */
export function saveTail(tail, known) {
  return write(known, () => [[TAIL, tail]], false);
}

/* the original of a piece that could not be read in full, kept beside it and read back before anything is written over it */
export async function setAside(piece) {
  const name = 'aside-' + new Date().toISOString();
  await tx('readwrite', s => {
    s.put(piece, name);
    s.getAllKeys().onsuccess = e => {
      const old = e.target.result.filter(k => String(k).startsWith('aside-')).sort().slice(0, -3);
      for (const k of old) s.delete(k);
    };
  });
  const kept = await tx('readonly', (s, out) => {
    s.getKey(name).onsuccess = e => {
      out.value = e.target.result;
    };
  });
  if (kept !== name) throw new Error('the copy did not land');
  return name;
}

export async function askToKeep() {
  /* asks the browser to keep this app's storage; home-screen apps usually get it */
  try { return navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; } catch (e) { return false; }
}

/* the photo he draws over (α1.1). It is no part of the piece, so it never touches its stamps. How it lies is a small setting, written
   at once: a record here could still be on its way when the app is put away */
const PHOTO = 'photo', LOOK = 'photo-look';
export async function savePhoto(photo, look) {
  await tx('readwrite', s => s.put(photo, PHOTO));
  setSetting(LOOK, look);
}
/* only for the photo that is there: another tab may have brought in another one since */
export function savePhotoLook(look) {
  const there = getSetting(LOOK, null);
  if (!there || there.id === look.id) setSetting(LOOK, look);
}
export function dropPhoto() { return tx('readwrite', s => s.delete(PHOTO)); }
export async function loadPhoto() {
  const photo = await tx('readonly', (s, out) => {
    s.get(PHOTO).onsuccess = e => {
      out.value = e.target.result;
    };
  });
  return { photo, look: getSetting(LOOK, null) };
}

/* small settings (tone, feedback notes) live beside the piece */
export function getSetting(k, d) {
  try { const v = localStorage.getItem('cl.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; }
}
export function setSetting(k, v) {
  try { localStorage.setItem('cl.' + k, JSON.stringify(v)); } catch (e) { /* private mode: lives for the session only */ }
}
