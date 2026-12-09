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

/** Skills the procedural generator can produce challenges for (covers all 4 pillars incl. conditionals). */
export const ADAPTIVE_SKILLS: SkillTag[] = [
  'sequencing',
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
const TARGET_OFFSET = 120;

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

  const merged: PlayerSkillProfile = {
    ...profile,
    skills: { ...profile.skills, [signal.skill]: next },
    habits,
    totalSolved: profile.totalSolved + (signal.success ? 1 : 0),
    lastSkill: signal.skill,
  };
  const badges = badgesFor(merged);
  const newBadges = badges.filter((b) => !profile.badges.includes(b));
  merged.badges = [...profile.badges, ...newBadges];

  const guardrail: Guardrail =
    next.failStreak >= 3
      ? 'bridge'
      : next.failStreak === 2
        ? 'scaffold'
        : next.streak >= 3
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

/** Difficulty to aim for in the next challenge of this skill. */
export function pickTargetDifficulty(
  profile: PlayerSkillProfile,
  skill: SkillTag,
  override?: 'bridge' | 'stretch',
): number {
  const s = profile.skills[skill];
  let d = s.rating - TARGET_OFFSET;
  if (override === 'bridge' || s.failStreak >= 3) d -= 120;
  if (override === 'stretch' || s.streak >= 3) d += 150;
  return clamp(Math.round(d), 700, 1480);
}

/** Picks the next skill: avoids repeating the last one, favours the least-practised. */
export function pickNextAdaptiveSkill(profile: PlayerSkillProfile, allowed?: SkillTag[]): SkillTag {
  const pool = allowed && allowed.length > 0 ? allowed : ADAPTIVE_SKILLS;
  let candidates = pool;
  if (pool.length > 1 && profile.lastSkill) {
    const without = pool.filter((s) => s !== profile.lastSkill);
    if (without.length > 0) candidates = without;
  }
  return [...candidates].sort((a, b) => profile.skills[a].attempts - profile.skills[b].attempts)[0];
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
