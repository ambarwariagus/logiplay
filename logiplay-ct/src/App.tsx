import { useCallback, useEffect, useRef, useState } from 'react';
import type { Block, FunctionTable, RunResult } from './game/engine.ts';
import { runProgram, starsFor } from './game/engine.ts';
import { totalProgramBlocks } from './game/program.ts';
import type { Guardrail, PlayerSkillProfile } from './game/adaptive.ts';
import {
  applyPlacement,
  noteAdaptiveServed,
  ratingToRank,
  recordAttempt,
} from './game/adaptive.ts';
import { generateAdaptiveChallenge } from './game/generator.ts';
import {
  ALL_CHALLENGES,
  PLACEMENT_CHALLENGES,
  worldOf,
} from './game/adventure.ts';
import { buildLevelSession } from './game/session.ts';
import type { Challenge, SkillTag } from './game/types.ts';
import { PHASE_META } from './game/types.ts';
import {
  bumpLevelPlayCount,
  getAccessory,
  getAvatar,
  getLevelPlayCount,
  getSoundEnabled,
  loadProgress,
  loadSkillProfile,
  saveSkillProfile,
  saveStars,
  setAccessory,
  setAvatar,
  setSoundEnabled,
} from './game/storage.ts';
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
import SuccessModal from './components/SuccessModal.tsx';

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

  // Multi-case session state (each level runs 2–6 varied cases, fresh on every replay)
  const [sessionBase, setSessionBase] = useState<Challenge>(ALL_CHALLENGES[0]);
  const [sessionCases, setSessionCases] = useState<Challenge[]>([ALL_CHALLENGES[0]]);
  const [caseIdx, setCaseIdx] = useState(0);
  const [sessionWrongs, setSessionWrongs] = useState(0);
  const [sessionHints, setSessionHints] = useState(0);
  const [sessionMinStars, setSessionMinStars] = useState(3);
  const [caseToast, setCaseToast] = useState<string | null>(null);
  const caseTimerRef = useRef<number | null>(null);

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

  const clearCaseTimer = useCallback(() => {
    if (caseTimerRef.current !== null) {
      window.clearTimeout(caseTimerRef.current);
      caseTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearCaseTimer(), [clearCaseTimer]);

  const exitToMap = useCallback(() => {
    clearCaseTimer();
    stopAudio();
    setCaseToast(null);
    setPlaying(false);
    setShowSuccess(false);
    setView('map');
  }, [clearCaseTimer, stopAudio]);

  // Bulletproof guard: leaving play screen always silences all narration & SFX.
  useEffect(() => {
    if (view === 'map') stopAudio();
  }, [view, stopAudio]);

  useEffect(() => {
    void (async () => {
      const local = await loadProgress();
      setProgress(local);
    })();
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

  const startWorldSession = useCallback(
    (base: Challenge) => {
      clearCaseTimer();
      setAdaptiveSkillFilter(undefined);
      const playCount = getLevelPlayCount(base.id);
      const cases = buildLevelSession(base, playCount);
      setSessionBase(base);
      setSessionCases(cases);
      setCaseIdx(0);
      setSessionWrongs(0);
      setSessionHints(0);
      setSessionMinStars(3);
      setCaseToast(null);
      openChallenge(cases[0], 'world');
    },
    [clearCaseTimer, openChallenge],
  );

  function handleSelectWorldChallenge(c: Challenge) {
    sfx.tap();
    startWorldSession(c);
  }

  function handleStartAdaptive(skill?: SkillTag) {
    clearCaseTimer();
    sfx.tap();
    setAdaptiveSkillFilter(skill);
    const next = generateAdaptiveChallenge(profile, { skill });
    const tracked = noteAdaptiveServed(profile, next.skill);
    setProfile(tracked);
    saveSkillProfile(tracked);
    setSessionBase(next);
    setSessionCases([next]);
    setCaseIdx(0);
    setCaseToast(null);
    openChallenge(next, 'adaptive', 'core');
  }

  function handleStartPlacement() {
    clearCaseTimer();
    sfx.tap();
    setAdaptiveSkillFilter(undefined);
    setPlacementIdx(0);
    setPlacementResults([]);
    setSessionBase(PLACEMENT_CHALLENGES[0]);
    setSessionCases(PLACEMENT_CHALLENGES);
    setCaseIdx(0);
    setCaseToast(null);
    openChallenge(PLACEMENT_CHALLENGES[0], 'placement');
  }

  function handleTryBridge() {
    clearCaseTimer();
    sfx.tap();
    const bridge = generateAdaptiveChallenge(profile, {
      skill: challenge.skill,
      override: 'bridge',
    });
    const tracked = noteAdaptiveServed(profile, bridge.skill);
    setProfile(tracked);
    saveSkillProfile(tracked);
    setSessionBase(bridge);
    setSessionCases([bridge]);
    setCaseIdx(0);
    setCaseToast(null);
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

      if (msg) {
        setMascotMsg(msg);
        speak(msg);
      }
    },
    [failCount, profile, challenge, hintsUsed, usedStepInChallenge, speak],
  );

  const handleSuccess = useCallback(
    (stars: number, attemptsCount: number) => {
      stopAudio();
      setPsStep('done');
      if (sessionMode === 'placement') {
        sfx.success();
        const nextResults = [
          ...placementResults,
          { skill: challenge.skill, difficulty: challenge.difficulty, success: attemptsCount <= 2 },
        ];
        setPlacementResults(nextResults);
        if (placementIdx + 1 < PLACEMENT_CHALLENGES.length) {
          const nextIdx = placementIdx + 1;
          setPlacementIdx(nextIdx);
          setCaseIdx(nextIdx);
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

      const totalWrongsNow = sessionWrongs + Math.max(0, attemptsCount - 1);
      const totalHintsNow = sessionHints + hintsUsed;
      const minStarsNow = Math.min(sessionMinStars, stars);

      // World multi-case progression: advance smoothly to next case before showing final modal!
      if (sessionMode === 'world' && caseIdx + 1 < sessionCases.length) {
        sfx.gem();
        const nextIdx = caseIdx + 1;
        setSessionWrongs(totalWrongsNow);
        setSessionHints(totalHintsNow);
        setSessionMinStars(minStarsNow);
        setCaseToast(`✨ Bagus! Lanjut Kasus ${nextIdx + 1} dari ${sessionCases.length}...`);
        clearCaseTimer();
        caseTimerRef.current = window.setTimeout(() => {
          caseTimerRef.current = null;
          setCaseToast(null);
          setCaseIdx(nextIdx);
          openChallenge(sessionCases[nextIdx], 'world');
        }, 620);
        return;
      }

      sfx.success();
      let finalStars = stars;
      let summaryNote: string | undefined;
      if (sessionMode === 'world') {
        const effStars =
          totalWrongsNow === 0 && totalHintsNow === 0
            ? 3
            : totalWrongsNow <= 2
              ? 2
              : 1;
        finalStars = Math.min(minStarsNow, effStars);
        setProgress((p) => ({
          ...p,
          [sessionBase.id]: Math.max(p[sessionBase.id] ?? 0, finalStars),
        }));
        void saveStars(sessionBase.id, finalStars);
        bumpLevelPlayCount(sessionBase.id);
        summaryNote = `✓ Semua ${sessionCases.length} kasus selesai! Main lagi untuk soal baru.`;
      } else if (sessionMode === 'adaptive') {
        const gStreak = res.profile.adaptiveStreak ?? 0;
        if (res.guardrail === 'stretch' || gStreak >= 3) {
          summaryNote = `🔥 Mantap! ${gStreak}× menang beruntun — tantangan berikutnya lebih menantang dengan jenis permainan berbeda!`;
        } else if (finalStars === 3 && res.ratingDelta > 0) {
          summaryNote = `📈 Kemampuanmu naik (+${res.ratingDelta})! Tantangan berikutnya otomatis disesuaikan.`;
        } else if (attemptsCount > 2 || hintsUsed > 0) {
          summaryNote = '🌱 Keren, kamu berhasil menyelesaikan! Tantangan berikutnya tetap ramah dan pas untukmu.';
        } else {
          summaryNote = '🧭 Tingkat kesulitan dan jenis permainan berikutnya disesuaikan otomatis!';
        }
      }

      const rank = ratingToRank(res.profile.skills[challenge.skill].rating);
      setSuccessMeta({
        stars: finalStars,
        rankUp: res.rankUp,
        rankLabel: `${rank.icon} ${rank.label}`,
        newBadges: res.newBadges,
        guardrail: res.guardrail,
        placementSummary: summaryNote,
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
      sessionWrongs,
      sessionHints,
      sessionMinStars,
      caseIdx,
      sessionCases,
      sessionBase.id,
      clearCaseTimer,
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
    }, 12000);
    return () => window.clearTimeout(t);
  }, [view, playing, showSuccess, idleTick]);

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
      const tracked = noteAdaptiveServed(profile, next.skill);
      setProfile(tracked);
      saveSkillProfile(tracked);
      setSessionBase(next);
      setSessionCases([next]);
      setCaseIdx(0);
      openChallenge(next, 'adaptive', 'core');
      return;
    }
    if (sessionMode === 'adaptive') {
      const isStretch = successMeta?.guardrail === 'stretch';
      const next = generateAdaptiveChallenge(profile, {
        skill: adaptiveSkillFilter,
        override: isStretch ? 'stretch' : undefined,
      });
      const tracked = noteAdaptiveServed(profile, next.skill);
      setProfile(tracked);
      saveSkillProfile(tracked);
      setSessionBase(next);
      setSessionCases([next]);
      setCaseIdx(0);
      openChallenge(next, 'adaptive', isStretch ? 'stretch' : 'core');
      return;
    }
    const w = worldOf(sessionBase);
    if (w) {
      const idx = w.challenges.findIndex((c) => c.id === sessionBase.id);
      if (idx >= 0 && idx + 1 < w.challenges.length) {
        startWorldSession(w.challenges[idx + 1]);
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
        : (profile.adaptiveStreak ?? 0) >= 2
          ? '🔥 Naik Tingkat'
          : '🧭 Adaptif';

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
          <h1 className="level-title">
            {sessionMode === 'world' ? sessionBase.title : challenge.title}
          </h1>
          <div className="title-pills">
            <span className="mode-pill">{modeBadge}</span>
            {sessionCases.length > 1 && (
              <span
                className="case-pill"
                data-case-index={caseIdx + 1}
                data-case-total={sessionCases.length}
                aria-label={`Kasus ${caseIdx + 1} dari ${sessionCases.length}`}
              >
                <span>
                  Kasus {caseIdx + 1}/{sessionCases.length}
                </span>
                <span className="case-dots" aria-hidden="true">
                  {sessionCases.map((cs, i) => (
                    <span
                      key={cs.id}
                      className={`case-dot${i < caseIdx ? ' done' : i === caseIdx ? ' cur' : ''}`}
                    />
                  ))}
                </span>
              </span>
            )}
          </div>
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

      {caseToast && (
        <div className="case-toast" role="status" aria-live="polite">
          {caseToast}
        </div>
      )}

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
        <SuccessModal
          avatar={avatar}
          accessory={accessory}
          stars={successMeta.stars}
          primaryLabel={sessionMode === 'adaptive' ? 'Tantangan Berikutnya' : 'Lanjut'}
          placementSummary={successMeta.placementSummary}
          rankUp={successMeta.rankUp}
          rankLabel={successMeta.rankLabel}
          newBadges={successMeta.newBadges}
          showReplay={sessionMode === 'world'}
          replayLabel="Soal Baru"
          onNext={handleNextAfterSuccess}
          onReplay={() => {
            stopAudio();
            sfx.tap();
            startWorldSession(sessionBase);
          }}
          onMap={exitToMap}
        />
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
