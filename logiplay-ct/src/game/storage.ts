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
const PLAY_COUNTS_KEY = 'logiplay_play_counts_v1';

export function getLevelPlayCount(levelId: string): number {
  try {
    const raw = localStorage.getItem(PLAY_COUNTS_KEY);
    if (!raw) return 0;
    const map = JSON.parse(raw) as Record<string, number>;
    return typeof map[levelId] === 'number' ? map[levelId] : 0;
  } catch {
    return 0;
  }
}

export function bumpLevelPlayCount(levelId: string): number {
  try {
    const raw = localStorage.getItem(PLAY_COUNTS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    const next = (typeof map[levelId] === 'number' ? map[levelId] : 0) + 1;
    map[levelId] = next;
    localStorage.setItem(PLAY_COUNTS_KEY, JSON.stringify(map));
    return next;
  } catch {
    return 1;
  }
}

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
    fresh.recentSkills = Array.isArray(parsed.recentSkills)
      ? parsed.recentSkills.filter((s): s is (typeof ALL_SKILLS)[number] => ALL_SKILLS.includes(s))
      : parsed.lastSkill
        ? [parsed.lastSkill]
        : [];
    fresh.adaptiveStreak = typeof parsed.adaptiveStreak === 'number' ? parsed.adaptiveStreak : 0;
    fresh.adaptiveFailStreak =
      typeof parsed.adaptiveFailStreak === 'number' ? parsed.adaptiveFailStreak : 0;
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

// ---- Avatar preference (local only, no PII) ----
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