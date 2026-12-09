// Silent, offline-first backend client. Fails quietly so the game keeps working
// without a server; queued progress is retried when online.
import {
  addPending,
  getAvatar,
  getPending,
  getSessionId,
  removePending,
  setSessionId,
} from './storage.ts';

const API_BASE =
  import.meta.env.VITE_API_BASE || (import.meta.env.DEV ? 'http://localhost:8080' : '');
// Static deploys (GitHub Pages) leave VITE_API_BASE unset => sync disabled, local-only.
const SYNC_ENABLED = API_BASE !== '';

async function api(path: string, init?: RequestInit): Promise<Response | null> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    const res = await fetch(`${API_BASE}${path}`, {
      ...init,
      signal: ctrl.signal,
      headers: { 'content-type': 'application/json' },
    });
    clearTimeout(timer);
    return res;
  } catch {
    return null;
  }
}

export async function ensureSession(): Promise<string | null> {
  if (!SYNC_ENABLED) return null;
  const existing = getSessionId();
  if (existing) return existing;
  const res = await api('/api/sessions', {
    method: 'POST',
    body: JSON.stringify({ avatar_id: getAvatar() }),
  });
  if (!res || !res.ok) return null;
  try {
    const data = (await res.json()) as { id?: string };
    if (data?.id) {
      setSessionId(data.id);
      return data.id;
    }
  } catch {
    /* ignore */
  }
  return null;
}

export async function pullProgress(): Promise<Record<string, number>> {
  if (!SYNC_ENABLED) return {};
  const id = await ensureSession();
  if (!id) return {};
  const res = await api(`/api/sessions/${id}/progress`);
  if (!res || !res.ok) return {};
  try {
    const rows = (await res.json()) as { level_id: string; stars: number }[];
    const out: Record<string, number> = {};
    for (const row of rows) out[row.level_id] = Math.max(out[row.level_id] ?? 0, row.stars);
    return out;
  } catch {
    return {};
  }
}

export async function flushPending(): Promise<void> {
  if (!SYNC_ENABLED) return;
  const pending = getPending();
  const ids = Object.keys(pending);
  if (ids.length === 0) return;
  const id = await ensureSession();
  if (!id) return;
  for (const levelId of ids) {
    const res = await api(`/api/sessions/${id}/progress`, {
      method: 'PUT',
      body: JSON.stringify({ level_id: levelId, stars: pending[levelId] }),
    });
    if (res && res.ok) removePending(levelId);
  }
}

export function enqueueAndSync(levelId: string, stars: number): void {
  if (!SYNC_ENABLED) return;
  addPending(levelId, stars);
  if (typeof navigator === 'undefined' || navigator.onLine) void flushPending();
}