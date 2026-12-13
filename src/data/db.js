// Couche IndexedDB de Verso : ouverture versionnée, migrations additives, promesses courtes.
// Règle : une écriture n'est confirmée qu'à tx.oncomplete (jamais à l'ouverture de la requête).

export const SCHEMA_VERSION = 1;
export const DB_NAME = 'verso';

/** Description déclarative des stores : [nom, keyPath, [[index, keyPath, options]]] */
export const STORES = [
  ['books', 'id', [['status', 'status'], ['isbn13', 'isbn13'], ['titleKey', 'titleKey'], ['updatedAt', 'updatedAt']]],
  ['readings', 'id', [['bookId', 'bookId'], ['state', 'state']]],
  ['sessions', 'id', [['day', 'day'], ['readingId', 'readingId'], ['bookDay', ['bookId', 'day']]]],
  ['quotes', 'id', [['bookId', 'bookId'], ['lang', 'lang'], ['createdAt', 'createdAt'], ['favorite', 'favorite']]],
  ['words', 'id', [['langTerm', ['lang', 'termKey'], { unique: true }], ['box', 'box'], ['nextReviewDay', 'nextReviewDay']]],
  ['wordTests', 'id', [['wordId', 'wordId']]],
  ['collections', 'id', [['name', 'name']]],
  ['interests', 'id', [['label', 'label']]],
  ['recommendations', 'id', [['status', 'status'], ['createdAt', 'createdAt']]],
  ['aiLog', 'id', [['at', 'at'], ['fn', 'fn']]],
  ['media', 'id', [['owner', ['ownerKind', 'ownerId']], ['sha256', 'sha256']]],
  ['events', 'id', [['at', 'at'], ['entity', ['entityType', 'entityId']]]],
  ['settings', 'id', []],
  ['meta', 'id', []],
  ['diag', 'id', [['at', 'at']]],
  ['drafts', 'id', []],
  ['snapshots', 'id', [['at', 'at']]],
];

export const STORE_NAMES = STORES.map((s) => s[0]);

/** migrations[n] fait passer de n à n+1. Idempotentes et additives. */
export const migrations = [
  (db) => {
    for (const [name, keyPath, indexes] of STORES) {
      if (db.objectStoreNames.contains(name)) continue;
      const os = db.createObjectStore(name, { keyPath });
      for (const [iname, ikp, opts] of indexes) os.createIndex(iname, ikp, opts || {});
    }
  },
];

export class DbTooNewError extends Error {
  constructor(found, expected) { super(`Base plus récente (${found}) que l'app (${expected}).`); this.name = 'DbTooNewError'; this.found = found; this.expected = expected; }
}

/** Ouvre la base. `idb` permet d'injecter fake-indexeddb en test. */
export function openDb({ idb = globalThis.indexedDB, name = DB_NAME, version = SCHEMA_VERSION, onVersionChange } = {}) {
  return new Promise((resolve, reject) => {
    if (!idb) return reject(new Error('IndexedDB indisponible'));
    const req = idb.open(name, version);
    req.onupgradeneeded = (ev) => {
      const db = req.result;
      const tx = req.transaction;
      for (let v = ev.oldVersion; v < version; v++) migrations[v](db, tx);
    };
    req.onblocked = () => reject(new Error('Ouverture bloquée par un autre onglet'));
    req.onerror = () => {
      const e = req.error;
      reject(e && e.name === 'VersionError' ? new DbTooNewError('?', version) : e);
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => { db.close(); onVersionChange && onVersionChange(); };
      resolve(db);
    };
  });
}

const wrap = (req) => new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });

/** Exécute fn(stores) dans une transaction, résout à oncomplete avec la valeur renvoyée. */
export function run(db, storeNames, mode, fn) {
  const names = Array.isArray(storeNames) ? storeNames : [storeNames];
  return new Promise((resolve, reject) => {
    let tx;
    try { tx = db.transaction(names, mode); } catch (e) { return reject(e); }
    const stores = Object.fromEntries(names.map((n) => [n, tx.objectStore(n)]));
    let out;
    tx.oncomplete = () => resolve(out);
    tx.onerror = (ev) => { ev.preventDefault && ev.preventDefault(); reject(tx.error || new Error('Erreur de stockage')); };
    tx.onabort = () => reject(tx.error || new Error('Transaction abandonnée'));
    Promise.resolve().then(() => fn(stores, wrap)).then((v) => { out = v; }, (e) => { try { tx.abort(); } catch {} reject(e); });
  });
}

export const getAll = (db, store) => run(db, store, 'readonly', (s, w) => w(s[store].getAll()));
export const getOne = (db, store, id) => run(db, store, 'readonly', (s, w) => w(s[store].get(id)));
export const getAllByIndex = (db, store, index, query) => run(db, store, 'readonly', (s, w) => w(s[store].index(index).getAll(query)));
export const clearStores = (db, names) => run(db, names, 'readwrite', (s, w) => Promise.all(names.map((n) => w(s[n].clear()))));
