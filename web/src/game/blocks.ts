import type { Block, PaletteKind } from './engine.ts';

export const BLOCK_META: Record<PaletteKind, { icon: string; label: string }> = {
  forward: { icon: '⬆️', label: 'Maju' },
  left: { icon: '↰', label: 'Belok Kiri' },
  right: { icon: '↱', label: 'Belok Kanan' },
  repeat: { icon: '🔁', label: 'Ulangi' },
  if: { icon: '❓', label: 'Jika' },
  callA: { icon: '📦', label: 'Paket A' },
  callB: { icon: '🧰', label: 'Paket B' },
};

export function blockMeta(b: Block): { icon: string; label: string } {
  if (b.type === 'call') return BLOCK_META[b.fn === 'A' ? 'callA' : 'callB'];
  return BLOCK_META[b.type];
}