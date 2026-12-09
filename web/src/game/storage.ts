// Anonymous, offline-first progress storage (IndexedDB). No PII.

const DB_NAME = 'logiplay';
const STORE = 'progress';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'levelId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadProgress(): Promise<Record<string, number>> {
  if (typeof indexedDB === 'undefined') return {};
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE, 'readonly').objectStore(STORE).getAll();
    req.onsuccess = () => {
      const out: Record<string, number> = {};
      for (const row of req.result as { levelId: string; stars: number }[]) {
        out[row.levelId] = row.stars;
      }
      resolve(out);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function saveStars(levelId: string, stars: number): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const store = db.transaction(STORE, 'readwrite').objectStore(STORE);
    const get = store.get(levelId);
    get.onsuccess = () => {
      const prev = (get.result as { stars: number } | undefined)?.stars ?? 0;
      store.put({ levelId, stars: Math.max(prev, stars) }).onsuccess = () => resolve();
    };
    get.onerror = () => reject(get.error);
  });
}

// ---- Anonymous session id + offline sync queue (no PII) ----
const SESSION_KEY = 'logiplay_session';
const PENDING_KEY = 'logiplay_pending';
const AVATAR_KEY = 'logiplay_avatar';

export function getAvatar(): string {
  try {
    return localStorage.getItem(AVATAR_KEY) || '🦊';
  } catch {
    return '🦊';
  }
}

export function setAvatar(avatar: string): void {
  try {
    localStorage.setItem(AVATAR_KEY, avatar);
  } catch {
    /* ignore */
  }
}

export function getSessionId(): string | null {
  try {
    return localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function setSessionId(id: string): void {
  try {
    localStorage.setItem(SESSION_KEY, id);
  } catch {
    /* ignore */
  }
}

export function getPending(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(PENDING_KEY) || '{}') as Record<string, number>;
  } catch {
    return {};
  }
}

export function addPending(levelId: string, stars: number): void {
  const pending = getPending();
  pending[levelId] = Math.max(pending[levelId] ?? 0, stars);
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify(pending));
  } catch {
    /* ignore */
  }
}

export function removePending(levelId: string): void {
  const pending = getPending();
  delete pending[levelId];
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify(pending));
  } catch {
    /* ignore */
  }
}