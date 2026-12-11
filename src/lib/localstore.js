// Salvataggio nel solo browser (modalità anonima): IndexedDB, niente sul server.
const DB = 'lavagna-b8'
const STORE = 'boards'

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function tx(mode, fn) {
  const db = await open()
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode)
    const r = fn(t.objectStore(STORE))
    t.oncomplete = () => resolve(r?.result)
    t.onerror = () => reject(t.error)
  })
}

export const localBoard = {
  load: () => tx('readonly', (s) => s.get('current')).catch(() => null),
  save: (board) => tx('readwrite', (s) => s.put(board, 'current')),
  clear: () => tx('readwrite', (s) => s.delete('current')),
}

// Libreria personale di chi usa la lavagna senza account.
export const localLibrary = {
  load: () => tx('readonly', (s) => s.get('library')).catch(() => null),
  save: (items) => tx('readwrite', (s) => s.put(items, 'library')),
}

// Preferenze piccole (elenco della classe, impostazioni): restano nel browser.
export const prefs = {
  get(key, fallback) {
    try {
      const v = localStorage.getItem('lavagna-b8:' + key)
      return v === null ? fallback : JSON.parse(v)
    } catch {
      return fallback
    }
  },
  set(key, value) {
    try {
      localStorage.setItem('lavagna-b8:' + key, JSON.stringify(value))
    } catch {
      /* spazio esaurito o modalità privata: si ignora */
    }
  },
}
