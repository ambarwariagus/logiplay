// Adaptive difficulty: Elo rating per skill + rule-based guardrails + Problem Solving stealth habits.
// Focused 4-pillar model: Algoritma (CT), Pola & Loop, Matematika (5 elemen), Logika & Data.
// Pure TS, runs offline in the client.
import type { CurriculumPhase, DomainId, SkillTag } from './types.ts';

export interface SkillRating {
  rating: number;
  attempts: number;
  solved: number;
  streak: number;
  failStreak: number;
  mastered: boolean;
  lastPlayedAt: number;
}

export interface AttemptSignal {
  challengeId: string;
  skill: SkillTag;
  difficulty: number;
  success: boolean;
  /** Attempt number within this challenge (1 = first try). */
  attempts: number;
  hintsUsed: number;
  stars: number;
  activeMs: number;
  usedStep?: boolean;
}

export interface ProblemSolvingHabits {
  /** Used Step-by-Step testing / planning before running. */
  stepUsed: number;
  /** Succeeded after 1 or more earlier mistakes (resilience / self-recovery). */
  selfRecovered: number;
  /** Achieved 3-star optimal efficiency. */
  optimalWins: number;
}

export interface PlayerSkillProfile {
  schemaVersion: 2;
  skills: Record<SkillTag, SkillRating>;
  habits: ProblemSolvingHabits;
  totalSolved: number;
  badges: string[];
  placementDone: boolean;
  lastSkill?: SkillTag;
  /** Recently served skills (most recent last) to prevent ping-pong repetition. */
  recentSkills?: SkillTag[];
  /** Cross-skill consecutive win streak for responsive adaptive difficulty scaling. */
  adaptiveStreak?: number;
  /** Cross-skill consecutive struggle streak for quick supportive scaffolding. */
  adaptiveFailStreak?: number;
}

export type Guardrail = 'bridge' | 'scaffold' | 'stretch' | 'normal';

export const ALL_SKILLS: SkillTag[] = [
  'sequencing',
  'loops',
  'functions',
  'conditionals',
  'debugging',
  'pattern',
  'math-balance',
  'math-fraction',
  'math-measure',
  'logic',
  'data-chart',
];

/** Skills the procedural generator can produce challenges for (covers all 10 worlds & 4 pillars). */
export const ADAPTIVE_SKILLS: SkillTag[] = [
  'sequencing',
  'debugging',
  'functions',
  'conditionals',
  'pattern',
  'math-balance',
  'math-fraction',
  'math-measure',
  'logic',
  'data-chart',
];

export const SKILL_DOMAIN: Record<SkillTag, DomainId> = {
  sequencing: 'ct',
  loops: 'pattern',
  functions: 'ct',
  conditionals: 'logic',
  debugging: 'ct',
  pattern: 'pattern',
  'math-balance': 'math',
  'math-fraction': 'math',
  'math-measure': 'math',
  logic: 'logic',
  'data-chart': 'logic',
};

export const DOMAIN_META: Record<DomainId, { label: string; icon: string }> = {
  ct: { label: 'Algoritma (CT)', icon: '🧭' },
  pattern: { label: 'Pola & Loop', icon: '🎵' },
  math: { label: 'Matematika', icon: '⚖️' },
  logic: { label: 'Logika & Data', icon: '🔮' },
};

export const DOMAINS: DomainId[] = ['ct', 'pattern', 'math', 'logic'];

export const START_RATING = 860;
const MIN_RATING = 650;
const MAX_RATING = 1550;
const TARGET_OFFSET = 60;
const MAX_RECENT_SKILLS = 6;

export function createDefaultProfile(): PlayerSkillProfile {
  const skills = {} as Record<SkillTag, SkillRating>;
  for (const s of ALL_SKILLS) {
    skills[s] = {
      rating: START_RATING,
      attempts: 0,
      solved: 0,
      streak: 0,
      failStreak: 0,
      mastered: false,
      lastPlayedAt: 0,
    };
  }
  return {
    schemaVersion: 2,
    skills,
    habits: { stepUsed: 0, selfRecovered: 0, optimalWins: 0 },
    totalSolved: 0,
    badges: [],
    placementDone: false,
    recentSkills: [],
    adaptiveStreak: 0,
    adaptiveFailStreak: 0,
  };
}

export function expectedSuccess(playerRating: number, challengeDifficulty: number): number {
  return 1 / (1 + 10 ** ((challengeDifficulty - playerRating) / 400));
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function ratingToRank(rating: number): {
  tier: 1 | 2 | 3 | 4;
  phase: CurriculumPhase;
  icon: string;
  label: string;
} {
  if (rating < 920) return { tier: 1, phase: 'F', icon: '🌱', label: 'Eksplorator' };
  if (rating < 1100) return { tier: 2, phase: 'A', icon: '🛠️', label: 'Perakit' };
  if (rating < 1280) return { tier: 3, phase: 'B', icon: '🏗️', label: 'Arsitek' };
  return { tier: 4, phase: 'C', icon: '🚀', label: 'Master' };
}

export function domainRating(profile: PlayerSkillProfile, domain: DomainId): number {
  const skills = ALL_SKILLS.filter((s) => SKILL_DOMAIN[s] === domain);
  const sum = skills.reduce((a, s) => a + profile.skills[s].rating, 0);
  return Math.round(sum / skills.length);
}

function badgesFor(p: PlayerSkillProfile): string[] {
  const out: string[] = [];
  const solved = (...s: SkillTag[]) => s.some((k) => p.skills[k].solved > 0);
  if (p.totalSolved >= 1) out.push('first-win');
  if (ALL_SKILLS.some((s) => p.skills[s].streak >= 3)) out.push('streak-3');
  const ct = solved('sequencing', 'functions', 'debugging');
  const pattern = solved('pattern', 'loops');
  const math = solved('math-balance', 'math-fraction', 'math-measure');
  const logic = solved('logic', 'conditionals', 'data-chart');
  const data = solved('data-chart');
  if (ct) out.push('ct-explorer');
  if (pattern) out.push('pattern-explorer');
  if (math) out.push('math-explorer');
  if (logic) out.push('logic-explorer');
  if (data) out.push('data-explorer');
  if (ct && pattern && math && logic) out.push('all-pillars');
  if (p.habits.selfRecovered >= 2) out.push('resilient-hero');
  if (p.totalSolved >= 10) out.push('master-10');
  return out;
}

export function recordAttempt(
  profile: PlayerSkillProfile,
  signal: AttemptSignal,
): {
  profile: PlayerSkillProfile;
  guardrail: Guardrail;
  ratingDelta: number;
  rankUp: boolean;
  newBadges: string[];
} {
  const prev = profile.skills[signal.skill];
  const E = expectedSuccess(prev.rating, signal.difficulty);
  let S = 1;
  if (!signal.success) S = 0;
  else if (signal.hintsUsed >= 2) S = 0.7;
  else if (signal.hintsUsed === 1 || signal.stars < 3) S = 0.85;

  let K = prev.attempts < 5 ? 64 : prev.attempts < 15 ? 40 : 24;
  if (signal.success && signal.stars >= 3 && signal.hintsUsed === 0 && prev.streak >= 2) K *= 1.35;
  if (!signal.success && signal.attempts > 1) K *= 0.5;

  const rating = clamp(Math.round(prev.rating + K * (S - E)), MIN_RATING, MAX_RATING);
  const attempts = prev.attempts + 1;
  const next: SkillRating = {
    rating,
    attempts,
    solved: prev.solved + (signal.success ? 1 : 0),
    streak: signal.success ? prev.streak + 1 : 0,
    failStreak: signal.success ? 0 : prev.failStreak + 1,
    mastered: rating >= 1150 && attempts >= 3,
    lastPlayedAt: Date.now(),
  };

  const habits: ProblemSolvingHabits = {
    stepUsed: profile.habits.stepUsed + (signal.usedStep ? 1 : 0),
    selfRecovered: profile.habits.selfRecovered + (signal.success && signal.attempts > 1 ? 1 : 0),
    optimalWins: profile.habits.optimalWins + (signal.success && signal.stars >= 3 ? 1 : 0),
  };

  const prevRecent = profile.recentSkills ?? (profile.lastSkill ? [profile.lastSkill] : []);
  const nextRecent = [...prevRecent.filter((s) => s !== signal.skill), signal.skill].slice(
    -MAX_RECENT_SKILLS,
  );
  const prevAdaptiveStreak = profile.adaptiveStreak ?? 0;
  const prevAdaptiveFail = profile.adaptiveFailStreak ?? 0;
  const adaptiveStreak = signal.success
    ? signal.stars >= 3 && signal.hintsUsed === 0
      ? prevAdaptiveStreak + 1
      : Math.max(1, prevAdaptiveStreak)
    : 0;
  const adaptiveFailStreak = signal.success ? 0 : prevAdaptiveFail + 1;

  const merged: PlayerSkillProfile = {
    ...profile,
    skills: { ...profile.skills, [signal.skill]: next },
    habits,
    totalSolved: profile.totalSolved + (signal.success ? 1 : 0),
    lastSkill: signal.skill,
    recentSkills: nextRecent,
    adaptiveStreak,
    adaptiveFailStreak,
  };
  const badges = badgesFor(merged);
  const newBadges = badges.filter((b) => !profile.badges.includes(b));
  merged.badges = [...profile.badges, ...newBadges];

  const guardrail: Guardrail =
    next.failStreak >= 3
      ? 'bridge'
      : next.failStreak === 2
        ? 'scaffold'
        : next.streak >= 3 || adaptiveStreak >= 3
          ? 'stretch'
          : 'normal';

  return {
    profile: merged,
    guardrail,
    ratingDelta: rating - prev.rating,
    rankUp: ratingToRank(rating).tier > ratingToRank(prev.rating).tier,
    newBadges,
  };
}

/** Records that a skill was just served in adaptive mode so repeated starts/exits still rotate cleanly. */
export function noteAdaptiveServed(profile: PlayerSkillProfile, skill: SkillTag): PlayerSkillProfile {
  const prevRecent = profile.recentSkills ?? (profile.lastSkill ? [profile.lastSkill] : []);
  const nextRecent = [...prevRecent.filter((s) => s !== skill), skill].slice(-MAX_RECENT_SKILLS);
  return {
    ...profile,
    lastSkill: skill,
    recentSkills: nextRecent,
  };
}

/** Difficulty to aim for in the next challenge of this skill (with cross-skill cold-start transfer & momentum). */
export function pickTargetDifficulty(
  profile: PlayerSkillProfile,
  skill: SkillTag,
  override?: 'bridge' | 'stretch',
): number {
  const s = profile.skills[skill];
  let effectiveRating = s.rating;

  // Cross-skill transfer: if this specific skill has few attempts, blend with the player's
  // proven performance across other skills so strong players aren't reset to TK on every new game type.
  if (s.attempts < 3) {
    const played = ALL_SKILLS.map((k) => profile.skills[k]).filter((r) => r.attempts > 0);
    if (played.length > 0) {
      const avgPlayed = played.reduce((sum, r) => sum + r.rating, 0) / played.length;
      const weight = s.attempts === 0 ? 0.65 : s.attempts === 1 ? 0.45 : 0.25;
      effectiveRating = s.rating * (1 - weight) + avgPlayed * weight;
    }
  }

  let d = effectiveRating - TARGET_OFFSET;
  const globalStreak = profile.adaptiveStreak ?? 0;
  const globalFail = profile.adaptiveFailStreak ?? 0;

  if (globalStreak >= 2 && s.failStreak === 0 && globalFail === 0) {
    d += Math.min(globalStreak - 1, 3) * 65;
  }
  if (globalFail >= 1) {
    d -= Math.min(globalFail, 2) * 85;
  }
  if (override === 'bridge' || s.failStreak >= 3) d -= 120;
  if (override === 'stretch' || s.streak >= 3) d += 120;
  return clamp(Math.round(d), 700, 1480);
}

const SKILL_FAMILY: Record<SkillTag, string> = {
  sequencing: 'grid',
  loops: 'grid',
  functions: 'grid',
  conditionals: 'grid',
  debugging: 'grid',
  pattern: 'pattern',
  'math-balance': 'balance',
  'math-fraction': 'fraction',
  'math-measure': 'measure',
  logic: 'logic',
  'data-chart': 'chart',
};

/**
 * Picks the next adaptive skill with true variety across all mechanics & domains:
 * 1. Excludes the recent history window (up to 5 skills) so 2 skills NEVER ping-pong.
 * 2. Prevents back-to-back identical visual mechanics (e.g. two Robot Grid skills in a row)
 *    and rotates across the 4 domains (CT, Pola, Matematika, Logika).
 * 3. Gently favours skills needing practice (capped weight) + controlled variety so every session feels fresh.
 */
export function pickNextAdaptiveSkill(
  profile: PlayerSkillProfile,
  allowed?: SkillTag[],
  rng: () => number = Math.random,
): SkillTag {
  const pool = allowed && allowed.length > 0 ? allowed : ADAPTIVE_SKILLS;
  if (pool.length === 1) return pool[0];

  const recent = profile.recentSkills && profile.recentSkills.length > 0
    ? profile.recentSkills
    : profile.lastSkill
      ? [profile.lastSkill]
      : [];

  // Keep a sliding cooldown window so the same 2 games can NEVER ping-pong.
  const cooldownCount = Math.min(5, pool.length - 1);
  const blocked = new Set(recent.slice(-cooldownCount));
  let candidates = pool.filter((s) => !blocked.has(s));
  if (candidates.length === 0) {
    const last = recent[recent.length - 1];
    candidates = pool.filter((s) => s !== last);
    if (candidates.length === 0) candidates = [...pool];
  }

  // Avoid repeating the same visual game mechanic (e.g. Robot Grid) in the last 2 turns.
  const recentFamilies = new Set(recent.slice(-2).map((s) => SKILL_FAMILY[s]));
  const diffFamily = candidates.filter((s) => !recentFamilies.has(SKILL_FAMILY[s]));
  if (diffFamily.length > 0) {
    candidates = diffFamily;
  } else {
    const lastFam = recent.length > 0 ? SKILL_FAMILY[recent[recent.length - 1]] : null;
    if (lastFam) {
      const notLastFam = candidates.filter((s) => SKILL_FAMILY[s] !== lastFam);
      if (notLastFam.length > 0) candidates = notLastFam;
    }
  }

  // Prefer rotating across the 4 learning domains (avoid repeating the exact same domain twice in a row).
  const lastSkill = recent[recent.length - 1];
  const lastDomain = lastSkill ? SKILL_DOMAIN[lastSkill] : null;
  if (lastDomain) {
    const diffDomain = candidates.filter((s) => SKILL_DOMAIN[s] !== lastDomain);
    if (diffDomain.length > 0) candidates = diffDomain;
  }

  // Score each candidate gently by practice need (capped so 0-attempt skills don't starve other games)
  // plus controlled jitter for natural variety.
  const avgRating =
    ALL_SKILLS.reduce((sum, k) => sum + profile.skills[k].rating, 0) / ALL_SKILLS.length;

  const scored = candidates.map((s) => {
    const st = profile.skills[s];
    const practiceGap = Math.max(0, 3 - Math.min(st.attempts, 3)); // 0..3 (capped!)
    const ratingNeed = st.rating < avgRating ? Math.min(2, (avgRating - st.rating) / 100) : 0;
    const masteryBonus = st.mastered ? -0.8 : 0.6;
    const jitter = rng() * 2.4;
    return { skill: s, score: practiceGap * 0.55 + ratingNeed * 0.7 + masteryBonus + jitter };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0].skill;
}

/** Sets starting ratings from the quick placement test (no age question needed). */
export function applyPlacement(
  profile: PlayerSkillProfile,
  results: { skill: SkillTag; difficulty: number; success: boolean }[],
): PlayerSkillProfile {
  const skills = { ...profile.skills };
  const ratings: number[] = [];
  for (const r of results) {
    const cur = skills[r.skill];
    const rating = clamp(r.success ? r.difficulty + 40 : r.difficulty - 120, MIN_RATING, MAX_RATING);
    skills[r.skill] = { ...cur, rating, lastPlayedAt: Date.now() };
    ratings.push(rating);
  }
  if (ratings.length > 0) {
    const avg = Math.round(ratings.reduce((a, b) => a + b, 0) / ratings.length);
    const derived = clamp(avg - 40, MIN_RATING, MAX_RATING);
    const placed = new Set(results.map((r) => r.skill));
    for (const s of ALL_SKILLS) {
      if (!placed.has(s)) skills[s] = { ...skills[s], rating: derived };
    }
  }
  return { ...profile, skills, placementDone: true };
}
