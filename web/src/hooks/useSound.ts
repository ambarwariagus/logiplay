import { useCallback, useMemo, useRef } from 'react';

export interface Sfx {
  tap: () => void;
  step: () => void;
  gem: () => void;
  success: () => void;
  oops: () => void;
}

type Note = { f: number; t: number; d: number; type?: OscillatorType; v?: number };

// Soft synthesized effects via Web Audio. Silent when disabled or unsupported.
export function useSound(enabled: boolean): Sfx {
  const ctxRef = useRef<AudioContext | null>(null);

  const play = useCallback(
    (notes: Note[]) => {
      if (!enabled) return;
      try {
        const AC: typeof AudioContext | undefined =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        if (!ctxRef.current) ctxRef.current = new AC();
        const ctx = ctxRef.current;
        if (ctx.state === 'suspended') void ctx.resume();
        const now = ctx.currentTime;
        for (const n of notes) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = n.type ?? 'sine';
          osc.frequency.setValueAtTime(n.f, now + n.t);
          const peak = n.v ?? 0.12;
          gain.gain.setValueAtTime(0.0001, now + n.t);
          gain.gain.exponentialRampToValueAtTime(peak, now + n.t + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + n.t + n.d);
          osc.connect(gain).connect(ctx.destination);
          osc.start(now + n.t);
          osc.stop(now + n.t + n.d + 0.05);
        }
      } catch {
        /* audio is optional */
      }
    },
    [enabled],
  );

  return useMemo<Sfx>(
    () => ({
      tap: () => play([{ f: 660, t: 0, d: 0.08 }]),
      step: () => play([{ f: 440, t: 0, d: 0.1, type: 'triangle', v: 0.08 }]),
      gem: () =>
        play([
          { f: 880, t: 0, d: 0.1 },
          { f: 1175, t: 0.08, d: 0.14 },
        ]),
      success: () =>
        play([
          { f: 523, t: 0, d: 0.15 },
          { f: 659, t: 0.12, d: 0.15 },
          { f: 784, t: 0.24, d: 0.15 },
          { f: 1047, t: 0.36, d: 0.3 },
        ]),
      oops: () =>
        play([
          { f: 330, t: 0, d: 0.15, type: 'triangle' },
          { f: 262, t: 0.14, d: 0.22, type: 'triangle' },
        ]),
    }),
    [play],
  );
}
