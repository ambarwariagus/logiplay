import { useEffect, useRef, useState } from 'react';
import type { PatternChallenge, PatternTile } from '../game/types.ts';
import type { GameProps } from './gameProps.ts';
import AvatarFace from './AvatarFace.tsx';

function ShapeSvg({ tile }: { tile: PatternTile }) {
  const stroke = '#24405e';
  const common = { fill: tile.bg, stroke, strokeWidth: 5, strokeLinejoin: 'round' as const };
  switch (tile.shape) {
    case 'circle':
      return <circle cx="50" cy="50" r="36" {...common} />;
    case 'square':
      return <rect x="16" y="16" width="68" height="68" rx="8" {...common} />;
    case 'triangle':
      return <polygon points="50,12 90,84 10,84" {...common} />;
    case 'star':
      return (
        <polygon
          points="50,8 61,38 93,38 67,57 77,89 50,70 23,89 33,57 7,38 39,38"
          {...common}
        />
      );
    case 'hex':
      return <polygon points="27,10 73,10 96,50 73,90 27,90 4,50" {...common} />;
    default:
      return null;
  }
}

function TileView({ tile }: { tile: PatternTile }) {
  if (tile.shape) {
    return (
      <svg className="tile-svg" viewBox="0 0 100 100" role="img" aria-label={tile.label}>
        <ShapeSvg tile={tile} />
      </svg>
    );
  }
  return (
    <span className={tile.emoji ? 'tile-num tile-emoji' : 'tile-num'} style={{ background: tile.bg }}>
      {tile.label}
    </span>
  );
}

export default function PatternGame({
  challenge: c,
  avatar,
  sfx,
  stopSpeech,
  onWrong,
  onComplete,
}: GameProps<PatternChallenge>) {
  const gapIdx = c.sequence.map((t, i) => (t === null ? i : -1)).filter((i) => i >= 0);
  const [filled, setFilled] = useState<(string | null)[]>(() => gapIdx.map(() => null));
  const [wrong, setWrong] = useState(0);
  const [shaking, setShaking] = useState<number[]>([]);
  const [locked, setLocked] = useState(false);
  const [crossing, setCrossing] = useState(false);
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

  const tileById = (id: string | null) => (id ? c.choices.find((t) => t.id === id) ?? null : null);

  function pickChoice(tile: PatternTile) {
    if (locked) return;
    const slot = filled.findIndex((f) => f === null);
    if (slot < 0) return;
    sfx.tap();
    const next = [...filled];
    next[slot] = tile.id;
    setFilled(next);
    if (next.some((f) => f === null)) return;

    // All gaps filled: evaluate.
    const bad = next.map((id, i) => (id === c.answers[i] ? -1 : i)).filter((i) => i >= 0);
    setLocked(true);
    if (bad.length === 0) {
      stopSpeech();
      sfx.gem();
      setCrossing(true);
      later(() => onComplete(wrong), 1300);
    } else {
      setWrong(wrong + 1);
      onWrong();
      sfx.oops();
      setShaking(bad);
      later(() => {
        setFilled(next.map((id, i) => (bad.includes(i) ? null : id)));
        setShaking([]);
        setLocked(false);
      }, 900);
    }
  }

  function clearGap(slot: number) {
    if (locked || filled[slot] === null) return;
    sfx.tap();
    const next = [...filled];
    next[slot] = null;
    setFilled(next);
  }

  let gapCounter = -1;
  return (
    <div className={crossing ? 'pattern-game crossing' : 'pattern-game'}>
      <div className="bridge-track" aria-hidden="true">
        <span className="bridge-avatar">
          <AvatarFace avatar={avatar} accessory="none" size="md" />
        </span>
        <span className="bridge-chest">🎁</span>
      </div>

      <div className="bridge" role="group" aria-label="Jembatan pola">
        {c.sequence.map((t, i) => {
          if (t) {
            return (
              <div className="bridge-tile" key={i}>
                <TileView tile={t} />
              </div>
            );
          }
          gapCounter += 1;
          const slot = gapCounter;
          const tile = tileById(filled[slot]);
          const cls = ['bridge-tile', 'gap'];
          if (tile) cls.push('filled');
          if (shaking.includes(slot)) cls.push('shake');
          return (
            <button
              key={i}
              className={cls.join(' ')}
              onClick={() => clearGap(slot)}
              aria-label={tile ? `Ubin terisi ${tile.label}, ketuk untuk menghapus` : 'Ubin kosong'}
            >
              {tile ? <TileView tile={tile} /> : <span className="gap-q">?</span>}
            </button>
          );
        })}
      </div>

      <div className="choices" role="group" aria-label="Pilihan ubin">
        {c.choices.map((t) => (
          <button
            key={t.id}
            className="choice-btn tile-choice"
            data-id={t.id}
            disabled={locked}
            onClick={() => pickChoice(t)}
            aria-label={`Pilih ubin ${t.label}`}
          >
            <TileView tile={t} />
          </button>
        ))}
      </div>
    </div>
  );
}
