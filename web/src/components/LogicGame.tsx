import { useEffect, useRef, useState } from 'react';
import type { LogicChallenge } from '../game/types.ts';
import type { GameProps } from './gameProps.ts';

export default function LogicGame({
  challenge: c,
  sfx,
  stopSpeech,
  onWrong,
  onComplete,
}: GameProps<LogicChallenge>) {
  // Sort mode state
  const [idx, setIdx] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [shaking, setShaking] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);

  // Deduce mode state
  const [eliminated, setEliminated] = useState<string[]>([]);
  const [pickedRight, setPickedRight] = useState(false);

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

  if (c.subMode === 'sort') {
    const sortC = c;
    const item = sortC.items[idx];
    const done = idx >= sortC.items.length;

    function pickBin(bin: 'left' | 'right') {
      if (locked || done || !item) return;
      if (bin === item.targetBin) {
        sfx.gem();
        setNote('Tepat sekali!');
        const nextIdx = idx + 1;
        setIdx(nextIdx);
        if (nextIdx >= sortC.items.length) {
          stopSpeech();
          setLocked(true);
          later(() => onComplete(wrong), 550);
        }
      } else {
        const w = wrong + 1;
        setWrong(w);
        onWrong();
        sfx.oops();
        setShaking(true);
        setLocked(true);
        setNote('Ups, cek aturannya lagi ya!');
        later(() => {
          setShaking(false);
          setLocked(false);
        }, 650);
      }
    }

    return (
      <div className="logic-game logic-sort" data-target={item?.targetBin ?? ''}>
        <div className="rule-card">
          <span className="rule-badge">{c.ruleBadge}</span>
          <span className="rule-text">{c.ruleText}</span>
        </div>

        <div className="sort-dots" aria-label={`Progres ${Math.min(idx, c.items.length)} dari ${c.items.length}`}>
          {c.items.map((it, i) => (
            <span
              key={it.id}
              className={`sort-dot${i < idx ? ' done' : i === idx ? ' cur' : ''}`}
            />
          ))}
        </div>

        <div className="sort-stage">
          {item ? (
            <div
              className={shaking ? 'sort-item shake' : 'sort-item'}
              style={{ background: item.colorBg }}
              aria-label={item.label}
            >
              <span className={item.numberVal !== undefined ? 'sort-num' : 'sort-emoji'}>
                {item.emoji}
              </span>
              {item.numberVal === undefined && <span className="sort-label">{item.label}</span>}
            </div>
          ) : (
            <div className="sort-item done">🎉</div>
          )}
        </div>

        {note && (
          <div className="logic-note" role="status">
            {note}
          </div>
        )}

        <div className="sort-bins" role="group" aria-label="Pilih keranjang">
          <button
            className="bin-btn bin-left"
            data-bin="left"
            disabled={locked || done}
            onClick={() => pickBin('left')}
          >
            <span className="bin-icon">{c.leftBinIcon}</span>
            <span className="bin-label">{c.leftBinLabel}</span>
          </button>
          <button
            className="bin-btn bin-right"
            data-bin="right"
            disabled={locked || done}
            onClick={() => pickBin('right')}
          >
            <span className="bin-icon">{c.rightBinIcon}</span>
            <span className="bin-label">{c.rightBinLabel}</span>
          </button>
        </div>
      </div>
    );
  }

  // Deduce mode
  const deduceC = c;
  function pickCandidate(id: string) {
    if (locked || pickedRight || eliminated.includes(id)) return;
    if (id === deduceC.answerId) {
      stopSpeech();
      sfx.gem();
      setPickedRight(true);
      setLocked(true);
      setNote('Ketemu! Hebat sekali, Detektif!');
      later(() => onComplete(wrong), 700);
    } else {
      const w = wrong + 1;
      setWrong(w);
      onWrong();
      sfx.oops();
      setEliminated((prev) => [...prev, id]);
      setNote('Bukan yang ini. Coba cek petunjuk lagi!');
    }
  }

  return (
    <div className="logic-game logic-deduce" data-answer={c.answerId}>
      <div className="deduce-question">{c.question}</div>

      <div className="clue-list">
        {c.clues.map((cl, i) => (
          <div key={i} className="clue-card">
            <span className="clue-icon">{cl.icon}</span>
            <span className="clue-text">{cl.text}</span>
          </div>
        ))}
      </div>

      {note && (
        <div className="logic-note" role="status">
          {note}
        </div>
      )}

      <div className="candidate-grid" role="group" aria-label="Pilihan detektif">
        {c.candidates.map((cand) => {
          const isOut = eliminated.includes(cand.id);
          const isWin = pickedRight && cand.id === c.answerId;
          return (
            <button
              key={cand.id}
              className={`cand-card${isOut ? ' eliminated' : ''}${isWin ? ' correct' : ''}`}
              data-id={cand.id}
              disabled={locked || isOut}
              onClick={() => pickCandidate(cand.id)}
              aria-label={`Pilih ${cand.label}`}
            >
              <span className="cand-emoji">{cand.emoji}</span>
              <span className="cand-badge">{cand.badge}</span>
              <span className="cand-label">{cand.label}</span>
              {isOut && <span className="cand-x">✕</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
