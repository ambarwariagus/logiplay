// Unified challenge model for LogiPlay v2: CT (grid), pola, matematika (timbangan), logika.
// Pure types + tiny pure helpers. No DOM, no enums (runnable directly by Node type stripping).
import type { Level } from './engine.ts';

export type CurriculumPhase = 'F' | 'A' | 'B' | 'C';

export const PHASE_META: Record<CurriculumPhase, string> = {
  F: 'TK / Fondasi',
  A: 'SD Kelas 1–2',
  B: 'SD Kelas 3–4',
  C: 'SD Kelas 5–6',
};

export type SkillTag =
  | 'sequencing'
  | 'loops'
  | 'functions'
  | 'conditionals'
  | 'debugging'
  | 'pattern'
  | 'math-balance'
  | 'logic';

export type DomainId = 'ct' | 'pattern' | 'math' | 'logic';

export interface ChallengeBase {
  id: string;
  worldId: string;
  title: string;
  curriculumPhase: CurriculumPhase;
  skill: SkillTag;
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

export type Challenge = GridChallenge | BalanceChallenge | PatternChallenge | LogicChallenge;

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
  }
  return errs;
}
