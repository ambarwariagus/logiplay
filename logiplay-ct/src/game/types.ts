// Unified challenge model for LogiPlay (Opsi A):
// Fokus tajam: Berpikir Komputasional (CT), Matematika (5 elemen Kurikulum Merdeka), Logika & Data, dan Problem Solving.
// Pure types + pure validators/evaluators. No DOM, no enums (runnable directly by Node type stripping).
import type { Level } from './engine.ts';

export type CurriculumPhase = 'F' | 'A' | 'B' | 'C';

export const PHASE_ORDER: Record<CurriculumPhase, number> = { F: 0, A: 1, B: 2, C: 3 };

export const PHASE_META: Record<CurriculumPhase, string> = {
  F: 'TK / Fondasi',
  A: 'SD Kelas 1–2',
  B: 'SD Kelas 3–4',
  C: 'SD Kelas 5–6',
};

/** Kishōtenketsu level-design stage: Ki (Intro) -> Sho (Practice) -> Ten (Twist) -> Ketsu (Boss Mastery). */
export type KishoStage = 'ki' | 'sho' | 'ten' | 'ketsu';

export const KISHO_META: Record<KishoStage, { icon: string; label: string }> = {
  ki: { icon: '🌱', label: 'Kenalkan' },
  sho: { icon: '🛠️', label: 'Latih' },
  ten: { icon: '⚡', label: 'Variasi' },
  ketsu: { icon: '👑', label: 'Ujian Boss' },
};

/** Pure visual mechanic family so every world enforces strict "one mechanic per world". */
export type MechanicKey =
  | 'pattern'
  | 'grid'
  | 'balance'
  | 'fraction'
  | 'measure'
  | 'chart'
  | 'logic-sort'
  | 'logic-deduce';

export type PillarTag = 'CT' | 'M' | 'L' | 'PS';

export const PILLAR_TAG_META: Record<PillarTag, { label: string; full: string }> = {
  CT: { label: 'CT', full: 'Berpikir Komputasional' },
  M: { label: 'M', full: 'Matematika' },
  L: { label: 'L', full: 'Logika & Data' },
  PS: { label: 'PS', full: 'Problem Solving' },
};

export type SkillTag =
  | 'sequencing'
  | 'loops'
  | 'functions'
  | 'conditionals'
  | 'debugging'
  | 'pattern'
  | 'math-balance'
  | 'math-fraction'
  | 'math-measure'
  | 'logic'
  | 'data-chart';

export type DomainId = 'ct' | 'pattern' | 'math' | 'logic';

export interface ChallengeBase {
  id: string;
  worldId: string;
  title: string;
  curriculumPhase: CurriculumPhase;
  skill: SkillTag;
  /** Measurable learning objective for this challenge (shown in UI & mastery report). */
  objective?: string;
  /** Kishōtenketsu progression stage inside its world. */
  kStage?: KishoStage;
  /** Pillar tags shown on subtle curriculum badges (CT, M, L, PS). */
  pillarTags?: PillarTag[];
  /** Elo-style difficulty rating (same scale as player skill rating). */
  difficulty: number;
  intro: string;
  hint: string;
  story?: string;
  isBoss?: boolean;
  isAdaptive?: boolean;
}

export interface GridChallenge extends ChallengeBase {
  kind: 'grid';
  level: Level;
}

export type BalanceToken =
  | { kind: 'objects'; emoji: string; count: number }
  | { kind: 'number'; value: number }
  | { kind: 'group'; times: number; each: number; emoji?: string }
  | { kind: 'mystery'; coeff: number; hiddenValue: number };

export interface BalanceChoice {
  id: string;
  label: string;
  emoji?: string;
  value: number;
}

export interface BalanceChallenge extends ChallengeBase {
  kind: 'balance';
  mode: 'add-weights' | 'solve-mystery';
  leftTokens: BalanceToken[];
  rightTokens: BalanceToken[];
  choices: BalanceChoice[];
  maxSlots: number;
  /** add-weights: weight to add on the right; solve-mystery: hidden value of the box. */
  targetAnswer: number;
}

export interface PatternTile {
  id: string;
  label: string;
  emoji?: string;
  bg: string;
  shape?: 'circle' | 'square' | 'triangle' | 'star' | 'hex';
}

export interface PatternChallenge extends ChallengeBase {
  kind: 'pattern';
  sequence: (PatternTile | null)[];
  choices: PatternTile[];
  /** Correct tile id for each gap (null entry in sequence), in order. */
  answers: string[];
}

export interface SortItem {
  id: string;
  emoji: string;
  label: string;
  colorBg: string;
  numberVal?: number;
  targetBin: 'left' | 'right';
}

export interface LogicSortChallenge extends ChallengeBase {
  kind: 'logic';
  subMode: 'sort';
  ruleBadge: string;
  ruleText: string;
  leftBinLabel: string;
  leftBinIcon: string;
  rightBinLabel: string;
  rightBinIcon: string;
  items: SortItem[];
}

export type DeduceAttr = 'hat' | 'item' | 'animal';

export interface DeduceCandidate {
  id: string;
  emoji: string;
  label: string;
  badge: string;
  attrs: Record<DeduceAttr, string>;
}

/** Machine-readable form of a clue so tests can prove the answer is unique. */
export interface DeduceRule {
  attr: DeduceAttr;
  value: string;
  negate: boolean;
}

export interface LogicDeduceChallenge extends ChallengeBase {
  kind: 'logic';
  subMode: 'deduce';
  question: string;
  clues: { icon: string; text: string }[];
  rules: DeduceRule[];
  candidates: DeduceCandidate[];
  answerId: string;
}

export type LogicChallenge = LogicSortChallenge | LogicDeduceChallenge;

// ---------- Math & Data (Kurikulum Merdeka Matematika: Pecahan, Pengukuran, Analisis Data) ----------
export interface FractionChallenge extends ChallengeBase {
  kind: 'mathdata';
  subMode: 'fraction';
  totalParts: number;
  targetParts: number;
  promptLabel: string;
  unitEmoji: string;
  visual: 'bar' | 'pizza';
}

export interface MeasureCup {
  id: string;
  label: string;
  amount: number;
  icon: string;
}

export interface MeasureChallenge extends ChallengeBase {
  kind: 'mathdata';
  subMode: 'measure';
  unit: string;
  maxLevel: number;
  startAmount: number;
  targetAmount: number;
  cups: MeasureCup[];
  liquidColor: string;
  goalEmoji: string;
}

export interface ChartBar {
  id: string;
  label: string;
  emoji: string;
  value: number;
  color: string;
}

export interface ChartChallenge extends ChallengeBase {
  kind: 'mathdata';
  subMode: 'chart';
  chartTitle: string;
  showIcons: boolean;
  bars: ChartBar[];
  question: string;
  choices: { id: string; label: string; emoji?: string }[];
  answerId: string;
}

export type MathDataChallenge = FractionChallenge | MeasureChallenge | ChartChallenge;

export type Challenge =
  | GridChallenge
  | BalanceChallenge
  | PatternChallenge
  | LogicChallenge
  | MathDataChallenge;

export function tokenValue(t: BalanceToken): number {
  switch (t.kind) {
    case 'objects':
      return t.count;
    case 'number':
      return t.value;
    case 'group':
      return t.times * t.each;
    case 'mystery':
      return t.coeff * t.hiddenValue;
  }
}

/**
 * Evaluates the scale for the current selection.
 * add-weights: selected values are added to the right side.
 * solve-mystery: the single selected value is the guess for the mystery box.
 */
export function evalBalance(
  c: BalanceChallenge,
  selectedValues: number[],
): { leftTotal: number; rightTotal: number; balanced: boolean } {
  const sel = selectedValues.reduce((a, b) => a + b, 0);
  const guess = selectedValues.length > 0 ? selectedValues[0] : 0;
  const side = (tokens: BalanceToken[], extra: number) =>
    tokens.reduce((sum, t) => {
      if (t.kind === 'mystery' && c.mode === 'solve-mystery') return sum + t.coeff * guess;
      return sum + tokenValue(t);
    }, extra);
  const leftTotal = side(c.leftTokens, 0);
  const rightTotal = side(c.rightTokens, c.mode === 'add-weights' ? sel : 0);
  return { leftTotal, rightTotal, balanced: leftTotal === rightTotal };
}

/** Checks via bounded BFS whether `targetAmount` is reachable from `startAmount` within `[0, maxLevel]`. */
export function canReachMeasure(c: MeasureChallenge): boolean {
  const visited = new Set<number>([c.startAmount]);
  const queue: { val: number; depth: number }[] = [{ val: c.startAmount, depth: 0 }];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.val === c.targetAmount) return true;
    if (cur.depth >= 8) continue;
    for (const cup of c.cups) {
      const next = cur.val + cup.amount;
      if (next >= 0 && next <= c.maxLevel && !visited.has(next)) {
        visited.add(next);
        queue.push({ val: next, depth: cur.depth + 1 });
      }
    }
  }
  return false;
}

/** Returns the exact visual mechanic key of a challenge (used to enforce 1-mechanic-per-world). */
export function mechanicOf(c: Challenge): MechanicKey {
  if (c.kind === 'grid') return 'grid';
  if (c.kind === 'pattern') return 'pattern';
  if (c.kind === 'balance') return 'balance';
  if (c.kind === 'mathdata') return c.subMode;
  return c.subMode === 'sort' ? 'logic-sort' : 'logic-deduce';
}

/** Structural validity check shared by tests (returns list of problems, empty = OK). */
export function validateChallenge(c: Challenge): string[] {
  const errs: string[] = [];
  if (!c.id || !c.title || !c.intro || !c.hint) errs.push('missing text fields');
  if (c.kind === 'balance') {
    const matches = c.choices.filter((ch) => ch.value === c.targetAnswer);
    if (matches.length !== 1) errs.push(`balance: target must appear exactly once (${matches.length})`);
    const vals = new Set(c.choices.map((ch) => ch.value));
    if (vals.size !== c.choices.length) errs.push('balance: duplicate choice values');
    const ok = evalBalance(c, [c.targetAnswer]);
    if (!ok.balanced) errs.push(`balance: target does not balance (${ok.leftTotal} vs ${ok.rightTotal})`);
    for (const ch of c.choices) {
      if (ch.value === c.targetAnswer) continue;
      if (evalBalance(c, [ch.value]).balanced) errs.push('balance: wrong choice also balances');
    }
    if (c.mode === 'solve-mystery') {
      const m = [...c.leftTokens, ...c.rightTokens].find((t) => t.kind === 'mystery');
      if (!m || m.kind !== 'mystery' || m.hiddenValue !== c.targetAnswer) errs.push('balance: mystery mismatch');
    }
  } else if (c.kind === 'pattern') {
    const gaps = c.sequence.filter((t) => t === null).length;
    if (gaps < 1 || gaps > 2) errs.push('pattern: gaps must be 1-2');
    if (c.answers.length !== gaps) errs.push('pattern: answers length != gaps');
    for (const a of c.answers) {
      if (!c.choices.some((ch) => ch.id === a)) errs.push(`pattern: answer ${a} missing in choices`);
    }
    const ids = new Set(c.choices.map((t) => t.id));
    if (ids.size !== c.choices.length) errs.push('pattern: duplicate choice ids');
  } else if (c.kind === 'logic') {
    if (c.subMode === 'sort') {
      if (c.items.length < 3) errs.push('logic: too few items');
      if (!c.items.some((i) => i.targetBin === 'left') || !c.items.some((i) => i.targetBin === 'right')) {
        errs.push('logic: both bins must be used');
      }
    } else {
      const ans = c.candidates.filter((x) => x.id === c.answerId);
      if (ans.length !== 1) errs.push('logic: answer not in candidates');
      if (c.clues.length < 2) errs.push('logic: too few clues');
      if (c.rules.length !== c.clues.length) errs.push('logic: rules/clues length mismatch');
      const matching = c.candidates.filter((cand) =>
        c.rules.every((r) => (cand.attrs[r.attr] === r.value) !== r.negate),
      );
      if (matching.length !== 1 || matching[0].id !== c.answerId) {
        errs.push(`logic: clues must leave exactly the answer (${matching.length})`);
      }
    }
  } else if (c.kind === 'mathdata') {
    if (c.subMode === 'fraction') {
      if (c.totalParts < 2 || c.totalParts > 8) errs.push('fraction: totalParts out of range');
      if (c.targetParts < 1 || c.targetParts >= c.totalParts) errs.push('fraction: targetParts out of range');
    } else if (c.subMode === 'measure') {
      if (c.startAmount === c.targetAmount) errs.push('measure: already at target');
      if (c.targetAmount <= 0 || c.targetAmount > c.maxLevel) errs.push('measure: target out of range');
      if (!canReachMeasure(c)) errs.push('measure: target not reachable with cups');
    } else if (c.subMode === 'chart') {
      if (c.bars.length < 3) errs.push('chart: too few bars');
      const ans = c.choices.filter((ch) => ch.id === c.answerId);
      if (ans.length !== 1) errs.push('chart: answerId missing or duplicate');
      const ids = new Set(c.choices.map((ch) => ch.id));
      if (ids.size !== c.choices.length) errs.push('chart: duplicate choice ids');
    }
  }
  return errs;
}
