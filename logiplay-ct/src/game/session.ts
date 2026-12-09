// Multi-case session builder grounded in early-childhood & elementary mastery research:
//   - Quick-trial mechanics (pattern, balance, fraction, chart): 4 (F), 5 (A), 5 (B), 6 (C) cases
//   - Multi-step mechanics (measure, logic-sort, logic-deduce): 3 (F), 3 (A), 4 (B), 4 (C) cases
//   - Coding puzzles (grid): 2 (F), 2 (A), 3 (B), 3 (C) cases
// Every replay generates a fresh set of concept-matched, unique, validated cases!
import type { Challenge, CurriculumPhase } from './types.ts';
import { mechanicOf, validateChallenge } from './types.ts';
import {
  generateBalanceChallenge,
  generateChartChallenge,
  generateConditionalChallenge,
  generateDebugChallenge,
  generateFractionChallenge,
  generateFunctionChallenge,
  generateGridChallenge,
  generateLogicDeduceChallenge,
  generateLogicSortChallenge,
  generateMeasureChallenge,
  generatePatternChallenge,
} from './generator.ts';

const QUICK_SIZES: Record<CurriculumPhase, number> = { F: 4, A: 5, B: 5, C: 6 };
const MULTI_SIZES: Record<CurriculumPhase, number> = { F: 3, A: 3, B: 4, C: 4 };
const GRID_SIZES: Record<CurriculumPhase, number> = { F: 2, A: 2, B: 3, C: 3 };

/** Standard research-backed number of cases per learning session for this challenge. */
export function sessionSizeFor(c: Challenge): number {
  const m = mechanicOf(c);
  if (m === 'grid') return GRID_SIZES[c.curriculumPhase];
  if (m === 'measure' || m === 'logic-sort' || m === 'logic-deduce') {
    return MULTI_SIZES[c.curriculumPhase];
  }
  return QUICK_SIZES[c.curriculumPhase];
}

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Content fingerprint so the same session avoids showing identical questions twice. */
export function caseSignature(c: Challenge): string {
  switch (c.kind) {
    case 'pattern':
      return `pat:${c.sequence.map((t) => t?.id ?? '_').join(',')}`;
    case 'balance':
      return `bal:${c.mode}:${JSON.stringify(c.leftTokens)}:${JSON.stringify(c.rightTokens)}`;
    case 'logic':
      return c.subMode === 'sort'
        ? `sort:${c.ruleText}:${c.items.map((i) => i.emoji).join(',')}`
        : `ded:${c.candidates.map((x) => `${x.emoji}${x.badge}`).join(',')}:${c.answerId}`;
    case 'mathdata':
      if (c.subMode === 'fraction') return `frac:${c.totalParts}:${c.targetParts}:${c.unitEmoji}`;
      if (c.subMode === 'measure') return `meas:${c.startAmount}:${c.targetAmount}:${c.unit}:${c.goalEmoji}`;
      return `chart:${c.chartTitle}:${c.question}:${c.bars.map((b) => b.value).join(',')}`;
    case 'grid':
      return `grid:${c.level.start.x},${c.level.start.y},${c.level.start.dir}:${c.level.goal.x},${c.level.goal.y}:${c.level.gems.length}:${c.level.walls.length}`;
  }
}

/** Keeps the target difficulty cleanly inside the base challenge's curriculum phase. */
function phaseSafeDifficulty(base: Challenge, delta: number): number {
  const bounds: Record<CurriculumPhase, [number, number]> = {
    F: [720, 910],
    A: [930, 1090],
    B: [1110, 1270],
    C: [1290, 1470],
  };
  const [lo, hi] = bounds[base.curriculumPhase];
  return Math.max(lo, Math.min(hi, base.difficulty + delta));
}

/** Generates a single fresh variant matching the exact mechanic, skill, and curriculum phase of `base`. */
export function generateVariantFor(base: Challenge, seed: number, slotIndex: number): Challenge {
  const diff = phaseSafeDifficulty(base, (slotIndex - 1) * 15);
  const mech = mechanicOf(base);
  let generated: Challenge;

  switch (mech) {
    case 'pattern':
      generated = generatePatternChallenge(diff, seed);
      break;
    case 'balance':
      generated = generateBalanceChallenge(diff, seed);
      break;
    case 'fraction':
      generated = generateFractionChallenge(diff, seed);
      break;
    case 'measure':
      generated = generateMeasureChallenge(diff, seed);
      break;
    case 'chart':
      generated = generateChartChallenge(diff, seed);
      break;
    case 'logic-sort':
      generated = generateLogicSortChallenge(diff, seed);
      break;
    case 'logic-deduce':
      generated = generateLogicDeduceChallenge(diff, seed);
      break;
    case 'grid':
      if (base.skill === 'conditionals') {
        generated = generateConditionalChallenge(diff, seed);
      } else if (base.skill === 'functions') {
        generated = generateFunctionChallenge(diff, seed);
      } else if (base.skill === 'debugging') {
        generated = generateDebugChallenge(diff, seed);
      } else {
        generated = generateGridChallenge(diff, seed);
      }
      break;
  }

  return {
    ...generated,
    id: `${base.id}__s${seed}_k${slotIndex}`,
    worldId: base.worldId,
    skill: base.skill,
    curriculumPhase: base.curriculumPhase,
    pillarTags: base.pillarTags ?? generated.pillarTags,
    isBoss: base.isBoss,
  };
}

/**
 * Builds a complete multi-case learning session for a level.
 * - replayCount === 0: Case 1 is the curated `base` challenge; Cases 2..N are fresh concept-matched variants.
 * - replayCount > 0: ALL Cases 1..N are freshly generated so every finished session yields new tasks on replay!
 */
export function buildLevelSession(base: Challenge, replayCount: number): Challenge[] {
  const count = sessionSizeFor(base);
  const cases: Challenge[] = [];
  const seen = new Set<string>();

  if (replayCount === 0) {
    cases.push(base);
    seen.add(caseSignature(base));
  }

  const baseSeed = (hashString(base.id) + (replayCount + 1) * 7919) >>> 0;
  let salt = 1;
  while (cases.length < count && salt < 120) {
    const seed = (baseSeed + salt * 104729) >>> 0;
    salt += 1;
    const candidate = generateVariantFor(base, seed, cases.length);
    if (validateChallenge(candidate).length > 0) continue;
    const sig = caseSignature(candidate);
    if (seen.has(sig) && salt < 80) continue;
    seen.add(sig);
    cases.push(candidate);
  }

  // Fallback safeguard if de-duplication ever runs short
  while (cases.length < count) {
    cases.push({ ...base, id: `${base.id}__fb${cases.length}` });
  }
  return cases;
}
