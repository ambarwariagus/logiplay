import { useEffect, useRef, useState } from 'react';
import type { MathDataChallenge } from '../game/types.ts';
import type { GameProps } from './gameProps.ts';

/** Visual Math & Data mini-game: Pecahan (Bilangan), Takaran (Pengukuran), dan Grafik (Analisis Data). */
export default function MathDataGame({
  challenge: c,
  sfx,
  stopSpeech,
  onWrong,
  onComplete,
}: GameProps<MathDataChallenge>) {
  const [wrong, setWrong] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);

  // Fraction state
  const [slices, setSlices] = useState<boolean[]>(() =>
    c.subMode === 'fraction' ? Array.from({ length: c.totalParts }, () => false) : [],
  );

  // Measure state
  const [amount, setAmount] = useState<number>(() =>
    c.subMode === 'measure' ? c.startAmount : 0,
  );

  // Chart state
  const [eliminated, setEliminated] = useState<string[]>([]);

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

  // ---- 1. FRACTION (Bilangan: Pecahan Visual) ----
  if (c.subMode === 'fraction') {
    const frac = c;
    const filled = slices.filter(Boolean).length;

    function toggleSlice(i: number) {
      if (locked) return;
      sfx.tap();
      setNote(null);
      setSlices((prev) => prev.map((v, idx) => (idx === i ? !v : v)));
    }

    function checkFraction() {
      if (locked) return;
      if (filled === frac.targetParts) {
        stopSpeech();
        sfx.gem();
        setLocked(true);
        setNote(`Tepat! ${filled}/${frac.totalParts} sesuai target!`);
        later(() => onComplete(wrong), 700);
      } else {
        const w = wrong + 1;
        setWrong(w);
        onWrong();
        sfx.oops();
        setNote(
          filled < frac.targetParts
            ? `Baru ${filled}/${frac.totalParts}, masih kurang sedikit!`
            : `Sudah ${filled}/${frac.totalParts}, kelebihan! Ketuk lagi untuk mengurangi.`,
        );
      }
    }

    return (
      <div className="mathdata-game md-fraction" data-target-parts={frac.targetParts}>
        <div className="md-target-banner">
          <span className="md-big-emoji">{frac.unitEmoji}</span>
          <div>
            <div className="md-banner-label">Target Pecahan</div>
            <div className="md-banner-val">{frac.promptLabel}</div>
          </div>
          <div className="md-counter">
            {filled} / {frac.totalParts}
          </div>
        </div>

        <div
          className={frac.visual === 'pizza' ? 'fraction-grid pizza' : 'fraction-grid bar'}
          style={{
            gridTemplateColumns:
              frac.visual === 'pizza'
                ? `repeat(${Math.min(frac.totalParts, 2)}, 1fr)`
                : `repeat(${Math.min(frac.totalParts, 4)}, 1fr)`,
          }}
          role="group"
          aria-label="Bagian pecahan"
        >
          {slices.map((on, i) => (
            <button
              key={i}
              className={on ? 'frac-slice on' : 'frac-slice'}
              data-slice={i}
              disabled={locked}
              onClick={() => toggleSlice(i)}
              aria-pressed={on}
              aria-label={`Bagian ${i + 1} ${on ? 'terisi' : 'kosong'}`}
            >
              <span className="frac-slice-emoji">{on ? frac.unitEmoji : '⬜'}</span>
              <span className="frac-slice-num">{i + 1}</span>
            </button>
          ))}
        </div>

        {note && (
          <div className="logic-note" role="status">
            {note}
          </div>
        )}

        <div className="md-actions">
          <button
            className="ctrl play md-check-btn"
            disabled={locked}
            onClick={checkFraction}
          >
            ✓ Cek Jawaban
          </button>
          <button
            className="ctrl reset"
            disabled={locked}
            onClick={() => {
              sfx.tap();
              setSlices(Array.from({ length: frac.totalParts }, () => false));
              setNote(null);
            }}
          >
            ↺ Kosongkan
          </button>
        </div>
      </div>
    );
  }

  // ---- 2. MEASURE (Pengukuran: Gelas Ukur & Takaran) ----
  if (c.subMode === 'measure') {
    const meas = c;
    const pct = Math.max(0, Math.min(100, (amount / meas.maxLevel) * 100));
    const targetPct = Math.max(0, Math.min(100, (meas.targetAmount / meas.maxLevel) * 100));

    function pour(delta: number) {
      if (locked) return;
      const next = amount + delta;
      if (next < 0 || next > meas.maxLevel) {
        const w = wrong + 1;
        setWrong(w);
        onWrong();
        sfx.oops();
        setNote(
          next > meas.maxLevel
            ? `Waduh, wadah penuh! Maksimal ${meas.maxLevel} ${meas.unit}.`
            : 'Wadah sudah kosong!',
        );
        return;
      }
      sfx.tap();
      setAmount(next);
      if (next === meas.targetAmount) {
        stopSpeech();
        sfx.gem();
        setLocked(true);
        setNote(`Tepat ${meas.targetAmount} ${meas.unit}! Sempurna!`);
        later(() => onComplete(wrong), 750);
      } else if (next > meas.targetAmount && !meas.cups.some((cup) => cup.amount < 0)) {
        const w = wrong + 1;
        setWrong(w);
        onWrong();
        sfx.oops();
        setNote(`Kelebihan (${next} ${meas.unit})! Tekan Tuang Ulang ya.`);
      } else {
        setNote(`Sekarang ${next} ${meas.unit} · Target ${meas.targetAmount} ${meas.unit}`);
      }
    }

    return (
      <div className="mathdata-game md-measure" data-target-amount={meas.targetAmount}>
        <div className="measure-stage">
          <div className="beaker" role="img" aria-label={`Gelas ukur ${amount} dari ${meas.maxLevel} ${meas.unit}`}>
            <div
              className="beaker-liquid"
              style={{ height: `${pct}%`, background: meas.liquidColor }}
            />
            <div className="beaker-target-line" style={{ bottom: `${targetPct}%` }}>
              <span className={targetPct > 76 ? 'target-tag below' : 'target-tag'}>
                {meas.goalEmoji} Target {meas.targetAmount} {meas.unit}
              </span>
            </div>
            <div className="beaker-readout">
              {amount} {meas.unit}
            </div>
          </div>

          <div className="measure-controls">
            <div className="cup-list">
              {meas.cups.map((cup) => (
                <button
                  key={cup.id}
                  className={cup.amount < 0 ? 'choice-btn cup-btn drain' : 'choice-btn cup-btn'}
                  data-cup={cup.id}
                  disabled={locked}
                  onClick={() => pour(cup.amount)}
                >
                  <span>{cup.icon}</span>
                  <span>{cup.label}</span>
                </button>
              ))}
            </div>
            <button
              className="ctrl reset"
              disabled={locked}
              onClick={() => {
                sfx.tap();
                setAmount(meas.startAmount);
                setNote(null);
              }}
            >
              ↺ Tuang Ulang
            </button>
          </div>
        </div>

        {note && (
          <div className="logic-note" role="status">
            {note}
          </div>
        )}
      </div>
    );
  }

  // ---- 3. CHART (Analisis Data: Piktogram & Diagram Batang) ----
  const chart = c;
  const maxVal = Math.max(...chart.bars.map((b) => b.value), 1);

  function pickChartChoice(id: string) {
    if (locked || eliminated.includes(id)) return;
    if (id === chart.answerId) {
      stopSpeech();
      sfx.gem();
      setLocked(true);
      setNote('Benar sekali! Analisis datamu tepat!');
      later(() => onComplete(wrong), 650);
    } else {
      const w = wrong + 1;
      setWrong(w);
      onWrong();
      sfx.oops();
      setEliminated((prev) => [...prev, id]);
      setNote('Belum tepat. Coba lihat tinggi batangnya lagi ya!');
    }
  }

  return (
    <div className="mathdata-game md-chart" data-answer={chart.answerId}>
      <div className="chart-title">📊 {chart.chartTitle}</div>
      <div className="chart-bars" role="img" aria-label={chart.chartTitle}>
        {chart.bars.map((b) => {
          const hPct = Math.max(18, Math.round((b.value / maxVal) * 100));
          return (
            <div key={b.id} className="chart-col">
              <div className="chart-val">{b.value}</div>
              <div className="chart-bar-wrap">
                <div
                  className="chart-bar"
                  style={{ height: `${hPct}%`, background: b.color }}
                >
                  {chart.showIcons && (
                    <div className="chart-icons">
                      {Array.from({ length: Math.min(b.value, 7) }, (_, i) => (
                        <span key={i}>{b.emoji}</span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div className="chart-label">
                {b.emoji} {b.label}
              </div>
            </div>
          );
        })}
      </div>

      <div className="deduce-question">{chart.question}</div>
      {note && (
        <div className="logic-note" role="status">
          {note}
        </div>
      )}

      <div className="choices" role="group" aria-label="Pilihan jawaban data">
        {chart.choices.map((ch) => {
          const out = eliminated.includes(ch.id);
          return (
            <button
              key={ch.id}
              className={out ? 'choice-btn eliminated' : 'choice-btn'}
              data-id={ch.id}
              disabled={locked || out}
              onClick={() => pickChartChoice(ch.id)}
            >
              {ch.emoji && <span>{ch.emoji}</span>}
              <span>{ch.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
