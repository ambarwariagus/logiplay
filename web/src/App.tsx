import { useCallback, useEffect, useRef, useState } from 'react';
import type { Block, FunctionTable, RunResult } from './game/engine.ts';
import { runProgram, starsFor } from './game/engine.ts';
import { totalProgramBlocks } from './game/program.ts';
import type { Guardrail, PlayerSkillProfile } from './game/adaptive.ts';
import { applyPlacement, ratingToRank, recordAttempt } from './game/adaptive.ts';
import { generateAdaptiveChallenge } from './game/generator.ts';
import {
  ALL_CHALLENGES,
  BADGES,
  PLACEMENT_CHALLENGES,
  worldOf,
} from './game/adventure.ts';
import type { Challenge, SkillTag } from './game/types.ts';
import { PHASE_META } from './game/types.ts';
import {
  getAccessory,
  getAvatar,
  getSoundEnabled,
  loadProgress,
  loadSkillProfile,
  saveSkillProfile,
  saveStars,
  setAccessory,
  setAvatar,
  setSoundEnabled,
} from './game/storage.ts';
import { enqueueAndSync, flushPending, pullProgress } from './game/api.ts';
import { useSpeech } from './hooks/useSpeech.ts';
import { useSound } from './hooks/useSound.ts';
import AdventureMap from './components/AdventureMap.tsx';
import MascotBar from './components/MascotBar.tsx';
import ProblemSolvingStrip from './components/ProblemSolvingStrip.tsx';
import type { ProblemStep } from './components/ProblemSolvingStrip.tsx';
import Board from './components/Board.tsx';
import ProgramEditor from './components/ProgramEditor.tsx';
import BalanceGame from './components/BalanceGame.tsx';
import PatternGame from './components/PatternGame.tsx';
import LogicGame from './components/LogicGame.tsx';
import MathDataGame from './components/MathDataGame.tsx';

type SessionMode = 'world' | 'adaptive' | 'placement';
type AdaptiveBranch = 'bridge' | 'core' | 'stretch';

interface SuccessMeta {
  stars: number;
  rankUp: boolean;
  rankLabel?: string;
  newBadges: string[];
  guardrail: Guardrail;
  placementSummary?: string;
}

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

const BREAK_REMINDER_MS = 20 * 60 * 1000;

export default function App() {
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [profile, setProfile] = useState<PlayerSkillProfile>(loadSkillProfile);
  const [avatar, setAvatarState] = useState<string>(getAvatar);
  const [accessory, setAccessoryState] = useState<string>(getAccessory);
  const [soundOn, setSoundOnState] = useState<boolean>(getSoundEnabled);

  const [view, setView] = useState<'map' | 'play'>('map');
  const [sessionMode, setSessionMode] = useState<SessionMode>('world');
  const [adaptiveBranch, setAdaptiveBranch] = useState<AdaptiveBranch>('core');
  const [adaptiveSkillFilter, setAdaptiveSkillFilter] = useState<SkillTag | undefined>(undefined);
  const [challenge, setChallenge] = useState<Challenge>(ALL_CHALLENGES[0]);

  // Placement state
  const [placementIdx, setPlacementIdx] = useState(0);
  const [placementResults, setPlacementResults] = useState<
    { skill: SkillTag; difficulty: number; success: boolean }[]
  >([]);

  // Grid-specific state
  const [program, setProgram] = useState<Block[]>([]);
  const [functions, setFunctions] = useState<FunctionTable>({});
  const [result, setResult] = useState<RunResult | null>(null);
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);

  // Per-challenge UX, problem-solving cycle & adaptive tracking
  const [psStep, setPsStep] = useState<ProblemStep>('understand');
  const [usedStepInChallenge, setUsedStepInChallenge] = useState(false);
  const [failCount, setFailCount] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [hintVisible, setHintVisible] = useState(false);
  const [idleAlert, setIdleAlert] = useState(false);
  const [idleTick, setIdleTick] = useState(0);
  const [mascotMsg, setMascotMsg] = useState('');
  const [showSuccess, setShowSuccess] = useState(false);
  const [successMeta, setSuccessMeta] = useState<SuccessMeta | null>(null);
  const [showBreakReminder, setShowBreakReminder] = useState(false);
  const startTsRef = useRef<number>(Date.now());

  const { speak, stop: stopSpeech } = useSpeech(soundOn);
  const sfx = useSound(soundOn);

  const stopAudio = useCallback(() => {
    stopSpeech();
    sfx.stopAll();
  }, [stopSpeech, sfx]);

  const exitToMap = useCallback(() => {
    stopAudio();
    setPlaying(false);
    setShowSuccess(false);
    setView('map');
  }, [stopAudio]);

  // Bulletproof guard: leaving play screen always silences all narration & SFX.
  useEffect(() => {
    if (view === 'map') stopAudio();
  }, [view, stopAudio]);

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

  useEffect(() => {
    const t = window.setTimeout(() => setShowBreakReminder(true), BREAK_REMINDER_MS);
    return () => window.clearTimeout(t);
  }, []);

  const resetRun = useCallback(() => {
    setResult(null);
    setCursor(0);
    setPlaying(false);
    setShowSuccess(false);
  }, []);

  const bumpIdle = useCallback(() => {
    setIdleTick((t) => t + 1);
    setIdleAlert(false);
  }, []);

  const openChallenge = useCallback(
    (next: Challenge, mode: SessionMode, branch: AdaptiveBranch = 'core') => {
      setChallenge(next);
      setSessionMode(mode);
      setAdaptiveBranch(branch);
      if (next.kind === 'grid') {
        setProgram(next.level.prefilled ? structuredClone(next.level.prefilled) : []);
        setFunctions(
          next.level.prefilledFunctions ? structuredClone(next.level.prefilledFunctions) : {},
        );
      } else {
        setProgram([]);
        setFunctions({});
      }
      resetRun();
      setPsStep('understand');
      setUsedStepInChallenge(false);
      setFailCount(0);
      setHintsUsed(0);
      setHintVisible(false);
      setIdleAlert(false);
      setSuccessMeta(null);
      setMascotMsg(next.intro);
      startTsRef.current = Date.now();
      setView('play');
      speak(next.intro);
    },
    [resetRun, speak],
  );

  function handleSelectWorldChallenge(c: Challenge) {
    sfx.tap();
    setAdaptiveSkillFilter(undefined);
    openChallenge(c, 'world');
  }

  function handleStartAdaptive(skill?: SkillTag) {
    sfx.tap();
    setAdaptiveSkillFilter(skill);
    const next = generateAdaptiveChallenge(profile, { skill });
    openChallenge(next, 'adaptive', 'core');
  }

  function handleStartPlacement() {
    sfx.tap();
    setAdaptiveSkillFilter(undefined);
    setPlacementIdx(0);
    setPlacementResults([]);
    openChallenge(PLACEMENT_CHALLENGES[0], 'placement');
  }

  function handleTryBridge() {
    sfx.tap();
    const bridge = generateAdaptiveChallenge(profile, {
      skill: challenge.skill,
      override: 'bridge',
    });
    openChallenge(bridge, 'adaptive', 'bridge');
  }

  const recordWrong = useCallback(
    (msg?: string) => {
      const nextFails = failCount + 1;
      setFailCount(nextFails);
      setPsStep('improve');
      const res = recordAttempt(profile, {
        challengeId: challenge.id,
        skill: challenge.skill,
        difficulty: challenge.difficulty,
        success: false,
        attempts: nextFails,
        hintsUsed,
        stars: 0,
        activeMs: Date.now() - startTsRef.current,
        usedStep: usedStepInChallenge,
      });
      setProfile(res.profile);
      saveSkillProfile(res.profile);

      if (nextFails >= 2) {
        setHintVisible(true);
        setMascotMsg(`Petunjuk: ${challenge.hint}`);
        speak(challenge.hint);
      } else if (msg) {
        setMascotMsg(msg);
        speak(msg);
      }
    },
    [failCount, profile, challenge, hintsUsed, usedStepInChallenge, speak],
  );

  const handleSuccess = useCallback(
    (stars: number, attemptsCount: number) => {
      stopAudio();
      sfx.success();
      setPsStep('done');
      if (sessionMode === 'placement') {
        const nextResults = [
          ...placementResults,
          { skill: challenge.skill, difficulty: challenge.difficulty, success: attemptsCount <= 2 },
        ];
        setPlacementResults(nextResults);
        if (placementIdx + 1 < PLACEMENT_CHALLENGES.length) {
          const nextIdx = placementIdx + 1;
          setPlacementIdx(nextIdx);
          openChallenge(PLACEMENT_CHALLENGES[nextIdx], 'placement');
          return;
        }
        const updated = applyPlacement(profile, nextResults);
        setProfile(updated);
        saveSkillProfile(updated);
        const passed = nextResults.filter((r) => r.success).length;
        const summary = `Tes selesai! ${passed} dari ${nextResults.length} tepat. Tantangan adaptif sudah disesuaikan untukmu!`;
        setSuccessMeta({
          stars: Math.max(1, Math.min(3, passed)),
          rankUp: false,
          newBadges: [],
          guardrail: 'normal',
          placementSummary: summary,
        });
        setShowSuccess(true);
        return;
      }

      if (sessionMode === 'world') {
        setProgress((p) => ({ ...p, [challenge.id]: Math.max(p[challenge.id] ?? 0, stars) }));
        void saveStars(challenge.id, stars);
        enqueueAndSync(challenge.id, stars);
      }

      const res = recordAttempt(profile, {
        challengeId: challenge.id,
        skill: challenge.skill,
        difficulty: challenge.difficulty,
        success: true,
        attempts: attemptsCount,
        hintsUsed,
        stars,
        activeMs: Date.now() - startTsRef.current,
        usedStep: usedStepInChallenge,
      });
      setProfile(res.profile);
      saveSkillProfile(res.profile);
      const rank = ratingToRank(res.profile.skills[challenge.skill].rating);
      setSuccessMeta({
        stars,
        rankUp: res.rankUp,
        rankLabel: `${rank.icon} ${rank.label}`,
        newBadges: res.newBadges,
        guardrail: res.guardrail,
      });
      setShowSuccess(true);
    },
    [
      stopAudio,
      sfx,
      sessionMode,
      placementResults,
      placementIdx,
      challenge,
      profile,
      hintsUsed,
      usedStepInChallenge,
      openChallenge,
    ],
  );

  const finishGrid = useCallback(
    (res: RunResult) => {
      if (challenge.kind !== 'grid') return;
      if (res.success) {
        const stars = starsFor(challenge.level, totalProgramBlocks(program, functions));
        handleSuccess(stars, failCount + 1);
      } else if (res.collided) {
        sfx.oops();
        recordWrong('Aduh, robot menabrak. Lihat blok yang disorot, coba perbaiki ya!');
      } else {
        sfx.oops();
        recordWrong('Belum sampai tujuan. Coba tambah atau geser bloknya ya!');
      }
    },
    [challenge, program, functions, failCount, handleSuccess, sfx, recordWrong],
  );

  useEffect(() => {
    if (!playing || !result || challenge.kind !== 'grid') return;
    const t = window.setTimeout(() => {
      if (cursor < result.steps.length - 1) {
        sfx.step();
        setCursor(cursor + 1);
      } else {
        setPlaying(false);
        finishGrid(result);
      }
    }, 450);
    return () => window.clearTimeout(t);
  }, [playing, cursor, result, challenge.kind, finishGrid, sfx]);

  useEffect(() => {
    if (view !== 'play' || playing || showSuccess) return;
    const t = window.setTimeout(() => {
      setIdleAlert(true);
      setMascotMsg(challenge.hint);
      speak(challenge.hint);
    }, 12000);
    return () => window.clearTimeout(t);
  }, [view, playing, showSuccess, idleTick, challenge, speak]);

  function onEditorChange(nextProgram: Block[], nextFunctions: FunctionTable) {
    sfx.tap();
    resetRun();
    setPsStep('plan');
    setProgram(nextProgram);
    setFunctions(nextFunctions);
  }

  function playGrid() {
    if (challenge.kind !== 'grid') return;
    bumpIdle();
    stopSpeech();
    sfx.tap();
    if (program.length === 0) {
      setMascotMsg('Tambahkan blok dulu ya!');
      speak('Tambahkan blok dulu ya!');
      return;
    }
    setPsStep('test');
    setShowSuccess(false);
    setResult(runProgram(challenge.level, program, functions));
    setCursor(0);
    setPlaying(true);
  }

  function stepGrid() {
    if (challenge.kind !== 'grid') return;
    bumpIdle();
    sfx.tap();
    if (program.length === 0) {
      setMascotMsg('Tambahkan blok dulu ya!');
      speak('Tambahkan blok dulu ya!');
      return;
    }
    setUsedStepInChallenge(true);
    setPsStep('test');
    const res = result ?? runProgram(challenge.level, program, functions);
    if (!result) {
      setResult(res);
      setCursor(0);
      setPlaying(false);
    }
    const base = result ? cursor : 0;
    if (base < res.steps.length - 1) {
      sfx.step();
      setCursor(base + 1);
    } else if (!showSuccess) {
      finishGrid(res);
    }
  }

  function resetGrid() {
    bumpIdle();
    sfx.tap();
    resetRun();
    setPsStep('plan');
  }

  function handleShowHint() {
    bumpIdle();
    sfx.tap();
    if (!hintVisible) setHintsUsed((h) => h + 1);
    setHintVisible(true);
    setMascotMsg(`Petunjuk: ${challenge.hint}`);
    speak(challenge.hint);
  }

  function handleNextAfterSuccess() {
    stopAudio();
    sfx.tap();
    if (sessionMode === 'placement') {
      const next = generateAdaptiveChallenge(profile);
      openChallenge(next, 'adaptive', 'core');
      return;
    }
    if (sessionMode === 'adaptive') {
      const isStretch = successMeta?.guardrail === 'stretch';
      const next = generateAdaptiveChallenge(profile, {
        skill: adaptiveSkillFilter,
        override: isStretch ? 'stretch' : undefined,
      });
      openChallenge(next, 'adaptive', isStretch ? 'stretch' : 'core');
      return;
    }
    const w = worldOf(challenge);
    if (w) {
      const idx = w.challenges.findIndex((c) => c.id === challenge.id);
      if (idx >= 0 && idx + 1 < w.challenges.length) {
        openChallenge(w.challenges[idx + 1], 'world');
        return;
      }
    }
    exitToMap();
  }

  if (view === 'map') {
    return (
      <>
        <AdventureMap
          progress={progress}
          profile={profile}
          avatar={avatar}
          accessory={accessory}
          soundOn={soundOn}
          onSelectChallenge={handleSelectWorldChallenge}
          onStartAdaptive={handleStartAdaptive}
          onStartPlacement={handleStartPlacement}
          onChangeAvatar={(a) => {
            sfx.tap();
            setAvatar(a);
            setAvatarState(a);
          }}
          onChangeAccessory={(id) => {
            sfx.tap();
            setAccessory(id);
            setAccessoryState(id);
          }}
          onToggleSound={() => {
            const next = !soundOn;
            setSoundEnabled(next);
            setSoundOnState(next);
          }}
        />
        {showBreakReminder && (
          <div className="break-banner" role="dialog" aria-label="Pengingat istirahat">
            <span>😴 Sudah 20 menit bermain! Yuk rentangkan tangan dan istirahatkan mata sebentar.</span>
            <button className="ctrl" onClick={() => setShowBreakReminder(false)}>
              Siap!
            </button>
          </div>
        )}
      </>
    );
  }

  const gridLevel = challenge.kind === 'grid' ? challenge.level : null;
  const robot =
    gridLevel && result
      ? result.steps[cursor].state
      : gridLevel
        ? { x: gridLevel.start.x, y: gridLevel.start.y, dir: gridLevel.start.dir }
        : null;
  const visited =
    gridLevel && result
      ? new Set(result.steps.slice(0, cursor + 1).map((s) => `${s.state.x},${s.state.y}`))
      : new Set<string>();
  const activePath = result ? result.steps[cursor].path : [];
  const collided = !!result?.collided && cursor >= result.steps.length - 1;
  const failPath = !playing && result && !result.success ? result.failPath : null;
  const pulsePalette =
    challenge.kind === 'grid' &&
    ((challenge.id === 't1-1' && program.length === 0) || idleAlert);

  const adaptiveLabel =
    adaptiveBranch === 'bridge'
      ? '🌱 Pemanasan'
      : adaptiveBranch === 'stretch'
        ? '🌟 Tantangan Bintang'
        : '🧭 Pas Untukmu';

  const modeBadge =
    sessionMode === 'placement'
      ? `🚀 Tes Cepat (${placementIdx + 1}/${PLACEMENT_CHALLENGES.length})`
      : sessionMode === 'adaptive'
        ? `${adaptiveLabel} · ${PHASE_META[challenge.curriculumPhase]}`
        : `${challenge.isBoss ? '👑 Boss · ' : ''}${PHASE_META[challenge.curriculumPhase]}`;

  return (
    <div className="screen play-screen" data-mode={sessionMode} data-kind={challenge.kind}>
      <header className="topbar">
        <button
          className="icon-btn"
          onClick={exitToMap}
          aria-label="Kembali ke peta"
        >
          ⬅
        </button>
        <div className="title-stack">
          <h1 className="level-title">{challenge.title}</h1>
          <span className="mode-pill">{modeBadge}</span>
        </div>
        <button
          className="icon-btn"
          onClick={() => {
            const next = !soundOn;
            setSoundEnabled(next);
            setSoundOnState(next);
          }}
          aria-label={soundOn ? 'Matikan suara' : 'Nyalakan suara'}
        >
          {soundOn ? '🔊' : '🔇'}
        </button>
      </header>

      <MascotBar
        avatar={avatar}
        accessory={accessory}
        message={mascotMsg}
        hintBlink={idleAlert || failCount >= 2}
        onRepeat={() => {
          bumpIdle();
          speak(mascotMsg || challenge.intro);
        }}
        onHint={handleShowHint}
      />

      <ProblemSolvingStrip
        step={psStep}
        pillarTags={challenge.pillarTags}
        objective={challenge.objective}
      />

      {failCount >= 3 && !showSuccess && sessionMode !== 'placement' && (
        <div className="bridge-offer">
          <span>Mau pemanasan yang lebih ringan dulu?</span>
          <button className="bridge-btn" onClick={handleTryBridge}>
            🌱 Coba Tantangan Pemanasan
          </button>
        </div>
      )}

      <div className="play-area">
        {challenge.kind === 'grid' && gridLevel && robot && (
          <>
            <Board level={gridLevel} robot={robot} collided={collided} visited={visited} />
            <div className="panel">
              <ProgramEditor
                key={challenge.id}
                level={gridLevel}
                program={program}
                functions={functions}
                activePath={activePath}
                failPath={failPath}
                pulsePalette={pulsePalette}
                onChange={onEditorChange}
                onInteract={bumpIdle}
              />
              <div className="controls">
                <button className="ctrl play" onClick={playGrid} aria-label="Jalankan program">
                  ▶ Jalankan
                </button>
                <button className="ctrl" onClick={stepGrid} aria-label="Langkah demi langkah">
                  ⏭ Langkah
                </button>
                <button className="ctrl reset" onClick={resetGrid} aria-label="Ulangi dari awal">
                  ↺ Ulangi
                </button>
              </div>
            </div>
          </>
        )}

        {challenge.kind === 'balance' && (
          <BalanceGame
            key={challenge.id}
            challenge={challenge}
            avatar={avatar}
            sfx={sfx}
            stopSpeech={stopSpeech}
            onWrong={() => {
              bumpIdle();
              recordWrong();
            }}
            onComplete={(wrong) => {
              const stars = wrong === 0 && hintsUsed === 0 ? 3 : wrong <= 1 ? 2 : 1;
              handleSuccess(stars, wrong + 1);
            }}
          />
        )}

        {challenge.kind === 'pattern' && (
          <PatternGame
            key={challenge.id}
            challenge={challenge}
            avatar={avatar}
            sfx={sfx}
            stopSpeech={stopSpeech}
            onWrong={() => {
              bumpIdle();
              recordWrong();
            }}
            onComplete={(wrong) => {
              const stars = wrong === 0 && hintsUsed === 0 ? 3 : wrong <= 1 ? 2 : 1;
              handleSuccess(stars, wrong + 1);
            }}
          />
        )}

        {challenge.kind === 'logic' && (
          <LogicGame
            key={challenge.id}
            challenge={challenge}
            avatar={avatar}
            sfx={sfx}
            stopSpeech={stopSpeech}
            onWrong={() => {
              bumpIdle();
              recordWrong();
            }}
            onComplete={(wrong) => {
              const stars = wrong === 0 && hintsUsed === 0 ? 3 : wrong <= 1 ? 2 : 1;
              handleSuccess(stars, wrong + 1);
            }}
          />
        )}

        {challenge.kind === 'mathdata' && (
          <MathDataGame
            key={challenge.id}
            challenge={challenge}
            avatar={avatar}
            sfx={sfx}
            stopSpeech={stopSpeech}
            onWrong={() => {
              bumpIdle();
              recordWrong();
            }}
            onComplete={(wrong) => {
              const stars = wrong === 0 && hintsUsed === 0 ? 3 : wrong <= 1 ? 2 : 1;
              handleSuccess(stars, wrong + 1);
            }}
          />
        )}
      </div>

      {showSuccess && successMeta && (
        <div className="overlay">
          <div className="success-card">
            <div className="success-title">Hebat!</div>
            <StarRow n={successMeta.stars} />
            {successMeta.placementSummary && (
              <p className="success-note">{successMeta.placementSummary}</p>
            )}
            {successMeta.rankUp && successMeta.rankLabel && (
              <div className="rank-up-pill">🎉 Naik Jenjang: {successMeta.rankLabel}!</div>
            )}
            {successMeta.newBadges.length > 0 && (
              <div className="new-badges">
                {successMeta.newBadges.map((id) => {
                  const b = BADGES.find((x) => x.id === id);
                  return b ? (
                    <span key={id} className="new-badge-pill">
                      {b.icon} Stiker Baru: {b.title}
                    </span>
                  ) : null;
                })}
              </div>
            )}
            <div className="success-actions">
              <button className="ctrl play" onClick={handleNextAfterSuccess}>
                {sessionMode === 'adaptive' ? 'Tantangan Berikutnya ▶' : 'Lanjut ▶'}
              </button>
              <button className="ctrl" onClick={exitToMap}>
                Peta
              </button>
            </div>
          </div>
        </div>
      )}

      {showBreakReminder && (
        <div className="break-banner" role="dialog" aria-label="Pengingat istirahat">
          <span>😴 Sudah 20 menit bermain! Yuk rentangkan tangan dan istirahatkan mata sebentar.</span>
          <button className="ctrl" onClick={() => setShowBreakReminder(false)}>
            Siap!
          </button>
        </div>
      )}
    </div>
  );
}
