import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { BalanceChallenge, BalanceToken } from '../game/types.ts';
import { evalBalance } from '../game/types.ts';
import type { GameProps } from './gameProps.ts';

function Token({ t, guess }: { t: BalanceToken; guess: number | null }): ReactNode {
  switch (t.kind) {
    case 'objects':
      return (
        <span className="tok tok-objects" aria-label={`${t.count} benda`}>
          {Array.from({ length: t.count }, (_, i) => (
            <span key={i}>{t.emoji}</span>
          ))}
        </span>
      );
    case 'number':
      return <span className="tok tok-number">{t.value}</span>;
    case 'group':
      return (
        <span className="tok tok-group">
          {t.emoji ?? '📦'} {t.times} × {t.each}
        </span>
      );
    case 'mystery':
      return (
        <span className="tok tok-mystery">
          {t.coeff > 1 ? `${t.coeff} × ` : ''}📦
          <span className="mystery-val">{guess === null ? '?' : guess}</span>
        </span>
      );
  }
}

export default function BalanceGame({
  challenge: c,
  sfx,
  stopSpeech,
  onWrong,
  onComplete,
}: GameProps<BalanceChallenge>) {
  const [selected, setSelected] = useState<number[]>([]);
  const [locked, setLocked] = useState(false);
  const [wrong, setWrong] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const timers = useRef<number[]>([]);

  useEffect(
    () => () => {
      timers.current.forEach((t) => window.clearTimeout(t));
    },
    [],
  );

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  const emoji = c.choices[0]?.emoji;
  const hasSelection = selected.length > 0;
  const ev = evalBalance(c, selected);
  const showTilt = c.mode === 'add-weights' || hasSelection;
  const diff = showTilt ? ev.leftTotal - ev.rightTotal : 0;
  const angle = -Math.max(-16, Math.min(16, diff * 3));
  const guess = c.mode === 'solve-mystery' && hasSelection ? selected[0] : null;

  let status = '⚖️ Seimbang!';
  let statusClass = 'ok';
  if (c.mode === 'solve-mystery' && !hasSelection) {
    status = 'Pilih angka untuk kotak 📦';
    statusClass = '';
  } else if (diff > 0) {
    status = '⬅️ Kiri lebih berat';
    statusClass = 'warn';
  } else if (diff < 0) {
    status = 'Kanan lebih berat ➡️';
    statusClass = 'warn';
  }

  function choose(value: number) {
    if (locked) return;
    sfx.tap();
    const next = [...selected, value].slice(0, c.maxSlots);
    setSelected(next);
    setNote(null);
    if (next.length < c.maxSlots) return;
    const res = evalBalance(c, next);
    setLocked(true);
    if (res.balanced) {
      stopSpeech();
      setNote('Seimbang! Hebat!');
      later(() => onComplete(wrong), 900);
    } else {
      const w = wrong + 1;
      setWrong(w);
      onWrong();
      sfx.oops();
      setNote('Belum seimbang. Coba angka lain ya!');
      later(() => {
        setSelected([]);
        setLocked(false);
      }, 1200);
    }
  }

  return (
    <div className="balance-game">
      <div className="scale">
        <div className="beam" style={{ transform: `rotate(${angle}deg)` }}>
          <div className="pan pan-left" style={{ transform: `rotate(${-angle}deg)` }}>
            <div className="pan-items">
              {c.leftTokens.map((t, i) => (
                <Token key={i} t={t} guess={guess} />
              ))}
            </div>
            <div className="pan-dish" />
          </div>
          <div className="pan pan-right" style={{ transform: `rotate(${-angle}deg)` }}>
            <div className="pan-items">
              {c.rightTokens.map((t, i) => (
                <Token key={i} t={t} guess={guess} />
              ))}
              {c.mode === 'add-weights' && (
                <span className={hasSelection ? 'tok tok-slot filled' : 'tok tok-slot'}>
                  {hasSelection ? (
                    emoji ? (
                      Array.from({ length: selected.reduce((a, b) => a + b, 0) }, (_, i) => (
                        <span key={i}>{emoji}</span>
                      ))
                    ) : (
                      selected.join(' + ')
                    )
                  ) : (
                    '?'
                  )}
                </span>
              )}
            </div>
            <div className="pan-dish" />
          </div>
        </div>
        <div className="scale-pole" />
        <div className="scale-base" />
      </div>

      <div className={`scale-status ${statusClass}`} role="status">
        {note ?? status}
      </div>

      <div className="choices" role="group" aria-label="Pilihan jawaban">
        {c.choices.map((ch) => (
          <button
            key={ch.id}
            className="choice-btn"
            data-value={ch.value}
            disabled={locked}
            onClick={() => choose(ch.value)}
            aria-label={`Pilih ${ch.label}`}
          >
            <span className="choice-num">{ch.label}</span>
            {ch.emoji && <span className="choice-emoji">{ch.emoji}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}
