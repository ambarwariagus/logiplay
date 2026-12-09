// Anonymous, offline-first progress storage (IndexedDB). No PII.
import type { PlayerSkillProfile } from './adaptive.ts';
import { ALL_SKILLS, createDefaultProfile } from './adaptive.ts';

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

// ---- Adaptive skill profile, accessory, sound (local only, no PII) ----
const SKILLS_KEY = 'logiplay_skills_v1';
const ACCESSORY_KEY = 'logiplay_accessory';
const SOUND_KEY = 'logiplay_sound';

export function loadSkillProfile(): PlayerSkillProfile {
  const fresh = createDefaultProfile();
  try {
    const raw = localStorage.getItem(SKILLS_KEY);
    if (!raw) return fresh;
    const parsed = JSON.parse(raw) as Omit<Partial<PlayerSkillProfile>, 'schemaVersion'> & {
      schemaVersion?: number;
    };
    if ((parsed.schemaVersion !== 1 && parsed.schemaVersion !== 2) || typeof parsed.skills !== 'object' || !parsed.skills) {
      return fresh;
    }
    for (const s of ALL_SKILLS) {
      const got = parsed.skills[s];
      if (got && typeof got.rating === 'number') fresh.skills[s] = { ...fresh.skills[s], ...got };
    }
    if (parsed.habits && typeof parsed.habits === 'object') {
      fresh.habits = {
        stepUsed: typeof parsed.habits.stepUsed === 'number' ? parsed.habits.stepUsed : 0,
        selfRecovered: typeof parsed.habits.selfRecovered === 'number' ? parsed.habits.selfRecovered : 0,
        optimalWins: typeof parsed.habits.optimalWins === 'number' ? parsed.habits.optimalWins : 0,
      };
    }
    fresh.totalSolved = typeof parsed.totalSolved === 'number' ? parsed.totalSolved : 0;
    fresh.badges = Array.isArray(parsed.badges) ? parsed.badges.filter((b) => typeof b === 'string') : [];
    fresh.placementDone = !!parsed.placementDone;
    fresh.lastSkill = parsed.lastSkill;
    return fresh;
  } catch {
    return fresh;
  }
}

export function saveSkillProfile(p: PlayerSkillProfile): void {
  try {
    localStorage.setItem(SKILLS_KEY, JSON.stringify(p));
  } catch {
    /* ignore */
  }
}

export function getAccessory(): string {
  try {
    return localStorage.getItem(ACCESSORY_KEY) || 'none';
  } catch {
    return 'none';
  }
}

export function setAccessory(id: string): void {
  try {
    localStorage.setItem(ACCESSORY_KEY, id);
  } catch {
    /* ignore */
  }
}

export function getSoundEnabled(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setSoundEnabled(on: boolean): void {
  try {
    localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
  } catch {
    /* ignore */
  }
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