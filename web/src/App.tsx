import { useCallback, useEffect, useState } from 'react';
import type { Block, FunctionTable, RunResult } from './game/engine.ts';
import { runProgram, starsFor } from './game/engine.ts';
import { LEVELS } from './game/levels.ts';
import { totalProgramBlocks } from './game/program.ts';
import { loadProgress, saveStars, getAvatar, setAvatar } from './game/storage.ts';
import { enqueueAndSync, flushPending, pullProgress } from './game/api.ts';
import { useSpeech } from './hooks/useSpeech.ts';
import Board from './components/Board.tsx';
import ProgramEditor from './components/ProgramEditor.tsx';

const TOPICS: Record<string, string> = {
  urutan: 'Pulau Langkah — Urutan & Algoritma',
  irama: 'Pulau Irama — Pola & Perulangan',
  rakit: 'Pulau Rakit — Memecah Masalah',
  saring: 'Pulau Saring — Saring & Kondisi',
  bengkel: 'Pulau Bengkel — Detektif Kode',
};

const AVATARS = ['🦊', '🐼', '🐸', '🐵', '🦁', '🐧', '🐯', '🐰'];

function StarRow({ n }: { n: number }) {
  return (
    <span className="stars">
      {[1, 2, 3].map((i) => (
        <span key={i} className={i <= n ? 'star on' : 'star'}>
          ★
        </span>
      ))}
    </span>
  );
}

export default function App() {
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [avatar, setAvatarState] = useState<string>(getAvatar);
  const [view, setView] = useState<'map' | 'play'>('map');
  const [levelIdx, setLevelIdx] = useState(0);
  const [program, setProgram] = useState<Block[]>([]);
  const [functions, setFunctions] = useState<FunctionTable>({});
  const [result, setResult] = useState<RunResult | null>(null);
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [idleTick, setIdleTick] = useState(0);
  const [showSuccess, setShowSuccess] = useState(false);

  const { speak } = useSpeech();
  const level = LEVELS[levelIdx];

  useEffect(() => {
    void (async () => {
      const local = await loadProgress();
      setProgress(local);
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      const remote = await pullProgress();
      const merged = { ...local };
      for (const [levelId, stars] of Object.entries(remote)) {
        if (stars > (local[levelId] ?? 0)) {
          merged[levelId] = stars;
          void saveStars(levelId, stars);
        }
      }
      setProgress(merged);
      void flushPending();
    })();
  }, []);

  useEffect(() => {
    const onOnline = () => void flushPending();
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

  const resetRun = useCallback(() => {
    setResult(null);
    setCursor(0);
    setPlaying(false);
    setShowSuccess(false);
  }, []);

  const bumpIdle = useCallback(() => setIdleTick((t) => t + 1), []);

  const finish = useCallback(
    (res: RunResult) => {
      if (res.success) {
        const stars = starsFor(level, totalProgramBlocks(program, functions));
        setProgress((p) => ({ ...p, [level.id]: Math.max(p[level.id] ?? 0, stars) }));
        void saveStars(level.id, stars);
        enqueueAndSync(level.id, stars);
        speak('Hebat! Kamu berhasil!');
        setShowSuccess(true);
      } else if (res.collided) {
        speak('Aduh, robot menabrak. Coba lagi ya!');
      } else {
        speak('Belum sampai tujuan. Coba lagi ya!');
      }
    },
    [level, program, functions, speak],
  );

  // Animate playback.
  useEffect(() => {
    if (!playing || !result) return;
    const t = setTimeout(() => {
      if (cursor < result.steps.length - 1) setCursor(cursor + 1);
      else {
        setPlaying(false);
        finish(result);
      }
    }, 480);
    return () => clearTimeout(t);
  }, [playing, cursor, result, finish]);

  // Idle hint after 12s of no interaction.
  useEffect(() => {
    if (view !== 'play' || playing || showSuccess) return;
    const t = setTimeout(() => speak(level.hint), 12000);
    return () => clearTimeout(t);
  }, [view, playing, showSuccess, idleTick, level, speak]);

  function startLevel(idx: number) {
    if (idx < 0 || idx >= LEVELS.length) {
      setView('map');
      return;
    }
    setLevelIdx(idx);
    const lv = LEVELS[idx];
    setProgram(lv.prefilled ? structuredClone(lv.prefilled) : []);
    setFunctions(lv.prefilledFunctions ? structuredClone(lv.prefilledFunctions) : {});
    resetRun();
    setView('play');
    speak(LEVELS[idx].intro);
  }

  function onEditorChange(nextProgram: Block[], nextFunctions: FunctionTable) {
    resetRun();
    setProgram(nextProgram);
    setFunctions(nextFunctions);
  }

  function play() {
    bumpIdle();
    if (program.length === 0) {
      speak('Tambahkan blok dulu ya!');
      return;
    }
    setShowSuccess(false);
    setResult(runProgram(level, program, functions));
    setCursor(0);
    setPlaying(true);
  }

  function step() {
    bumpIdle();
    if (program.length === 0) {
      speak('Tambahkan blok dulu ya!');
      return;
    }
    const res = result ?? runProgram(level, program, functions);
    if (!result) {
      setResult(res);
      setCursor(0);
      setPlaying(false);
    }
    const base = result ? cursor : 0;
    if (base < res.steps.length - 1) setCursor(base + 1);
    else if (!showSuccess) finish(res);
  }

  function reset() {
    bumpIdle();
    resetRun();
  }

  if (view === 'map') {
    return (
      <div className="screen map-screen">
        <header className="topbar">
          <h1>LogiPlay</h1>
        </header>
        <div className="avatar-row">
          {AVATARS.map((a) => (
            <button
              key={a}
              className={a === avatar ? 'avatar on' : 'avatar'}
              onClick={() => {
                setAvatar(a);
                setAvatarState(a);
              }}
              aria-label={`Pilih avatar ${a}`}
            >
              {a}
            </button>
          ))}
        </div>
        <div className="map-scroll">
          {Object.entries(TOPICS).map(([tid, title]) => {
            const items = LEVELS.map((lv, i) => ({ lv, i })).filter((x) => x.lv.topicId === tid);
            if (items.length === 0) return null;
            return (
              <section key={tid} className="topic-section">
                <h2 className="topic-title">{title}</h2>
                <div className="level-grid">
                  {items.map(({ lv, i }) => (
                    <button key={lv.id} className="level-card" onClick={() => startLevel(i)}>
                      <span className="level-num">{i + 1}</span>
                      <span className="level-name">{lv.title}</span>
                      <StarRow n={progress[lv.id] ?? 0} />
                    </button>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    );
  }

  const robot = result
    ? result.steps[cursor].state
    : { x: level.start.x, y: level.start.y, dir: level.start.dir };
  const visited = result
    ? new Set(result.steps.slice(0, cursor + 1).map((s) => `${s.state.x},${s.state.y}`))
    : new Set<string>();
  const activePath = result ? result.steps[cursor].path : [];
  const collided = playing && !!result?.collided && cursor >= result.steps.length - 1;

  return (
    <div className="screen play-screen">
      <header className="topbar">
        <button className="icon-btn" onClick={() => setView('map')} aria-label="Kembali ke peta">
          ⬅
        </button>
        <h1 className="level-title">{level.title}</h1>
        <button
          className="icon-btn"
          onClick={() => speak(level.intro)}
          aria-label="Ulangi instruksi suara"
        >
          🔊
        </button>
      </header>

      <div className="play-area">
        <Board level={level} robot={robot} collided={collided} visited={visited} />

        <div className="panel">
          <ProgramEditor
            key={level.id}
            level={level}
            program={program}
            functions={functions}
            activePath={activePath}
            onChange={onEditorChange}
            onInteract={bumpIdle}
          />
          <div className="controls">
            <button className="ctrl play" onClick={play} aria-label="Jalankan program">
              ▶ Jalankan
            </button>
            <button className="ctrl" onClick={step} aria-label="Langkah demi langkah">
              ⏭ Langkah
            </button>
            <button className="ctrl reset" onClick={reset} aria-label="Ulangi dari awal">
              ↺ Ulangi
            </button>
          </div>
        </div>
      </div>

      {showSuccess && (
        <div className="overlay">
          <div className="success-card">
            <div className="success-title">Hebat!</div>
            <StarRow n={starsFor(level, totalProgramBlocks(program, functions))} />
            <div className="success-actions">
              <button className="ctrl play" onClick={() => startLevel(levelIdx + 1)}>
                {levelIdx + 1 < LEVELS.length ? 'Lanjut ▶' : 'Selesai'}
              </button>
              <button className="ctrl" onClick={() => setView('map')}>
                Peta
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}