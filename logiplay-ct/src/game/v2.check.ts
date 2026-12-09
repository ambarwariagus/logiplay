import assert from 'node:assert';
import { LEVELS } from './levels.ts';
import type { Block } from './engine.ts';
import { runProgram, starsFor } from './engine.ts';
import { moveBlockAt, totalProgramBlocks } from './program.ts';
import {
  ACCESSORIES,
  ALL_CHALLENGES,
  BADGES,
  CHAPTERS,
  PLACEMENT_CHALLENGES,
  WORLDS,
  findChallengeById,
  phaseMastery,
  worldMastery,
} from './adventure.ts';
import {
  DOMAINS,
  applyPlacement,
  createDefaultProfile,
  domainRating,
  expectedSuccess,
  noteAdaptiveServed,
  pickNextAdaptiveSkill,
  pickTargetDifficulty,
  ratingToRank,
  recordAttempt,
} from './adaptive.ts';
import type { AttemptSignal } from './adaptive.ts';
import {
  generateAdaptiveChallenge,
  generateBalanceChallenge,
  generateChartChallenge,
  generateConditionalChallenge,
  generateFractionChallenge,
  generateGridChallenge,
  generateLogicChallenge,
  generateMeasureChallenge,
  generatePatternChallenge,
} from './generator.ts';
import { PHASE_ORDER, canReachMeasure, evalBalance, mechanicOf, validateChallenge } from './types.ts';
import type { Challenge } from './types.ts';
import { buildLevelSession, caseSignature, sessionSizeFor } from './session.ts';

// ---------- Structured Learning Trajectory & One-Mechanic-Per-World Invariants ----------
assert.equal(CHAPTERS.length, 3, 'three learning chapters');
assert.equal(WORLDS.length, 10, 'ten pure 1-mechanic worlds');
assert.equal(ALL_CHALLENGES.length, 56, 'fifty-six curated challenges');
const ids = new Set(ALL_CHALLENGES.map((c) => c.id));
assert.equal(ids.size, ALL_CHALLENGES.length, 'unique challenge ids');
for (const l of LEVELS) assert.ok(ids.has(l.id), `legacy level ${l.id} kept in a world`);

const worldOrder = new Map<string, number>();
WORLDS.forEach((w, idx) => {
  assert.equal(w.stageOrder, idx + 1, `${w.id} stageOrder matches sequential position`);
  worldOrder.set(w.id, w.stageOrder);
});

for (const w of WORLDS) {
  assert.ok(w.challenges.length >= 4, `${w.id} has >= 4 levels`);
  assert.ok(w.challenges[w.challenges.length - 1].isBoss, `${w.id} ends with a boss`);
  assert.equal(w.challenges[w.challenges.length - 1].kStage, 'ketsu', `${w.id} boss is ketsu`);
  assert.ok(w.pillarTags.length >= 2, `${w.id} has pillar tags`);

  // Prerequisite must point to an earlier stage in the trajectory.
  if (w.prerequisiteWorldId) {
    const pre = worldOrder.get(w.prerequisiteWorldId);
    assert.ok(pre !== undefined && pre < w.stageOrder, `${w.id} prereq ${w.prerequisiteWorldId} must come earlier`);
  }

  let prevDiff = -1;
  let prevPhase = -1;
  for (const c of w.challenges) {
    const errs = validateChallenge(c);
    assert.equal(errs.length, 0, `${c.id}: ${errs.join('; ')}`);
    assert.ok(c.difficulty >= 700 && c.difficulty <= 1480, `${c.id} difficulty in range`);
    assert.ok(c.objective && c.objective.length >= 10, `${c.id} has measurable objective`);
    assert.ok(c.kStage, `${c.id} has Kishotenketsu stage`);

    // 1. Strict ONE MECHANIC PER WORLD rule!
    assert.equal(
      mechanicOf(c),
      w.mechanic,
      `${w.id}/${c.id} violates 1-mechanic-per-world: got ${mechanicOf(c)}, expected ${w.mechanic}`,
    );

    // 2. Strict monotonic phase & difficulty trajectory inside every world!
    const pOrd = PHASE_ORDER[c.curriculumPhase];
    assert.ok(
      pOrd >= prevPhase,
      `${w.id}/${c.id} phase regressed (${c.curriculumPhase} after order ${prevPhase})`,
    );
    assert.ok(
      c.difficulty >= prevDiff,
      `${w.id}/${c.id} difficulty regressed (${c.difficulty} < ${prevDiff})`,
    );
    prevPhase = pOrd;
    prevDiff = c.difficulty;
  }
}

// Mastery calculation rubric tests
{
  const pola = WORLDS[0];
  assert.equal(worldMastery(pola, {}).status, 'belum');
  assert.equal(worldMastery(pola, { 'p-1': 3 }).status, 'berlatih');
  const fullProgress: Record<string, number> = {};
  for (const c of pola.challenges) fullProgress[c.id] = 3;
  const mastered = worldMastery(pola, fullProgress);
  assert.equal(mastered.status, 'dikuasai');
  assert.equal(mastered.percent, 100);
  const pmF = phaseMastery('F', { 'p-1': 3 });
  assert.ok(pmF.total >= 5 && pmF.solved === 1 && pmF.percent > 0);
}

for (const c of PLACEMENT_CHALLENGES) {
  const errs = validateChallenge(c);
  assert.equal(errs.length, 0, `${c.id}: ${errs.join('; ')}`);
}
assert.equal(PLACEMENT_CHALLENGES.length, 4);
assert.equal(findChallengeById('b-3')?.kind, 'balance');
assert.equal(findChallengeById('m-1')?.kind, 'mathdata');
assert.equal(findChallengeById('dc-1')?.kind, 'mathdata');
assert.equal(BADGES.length, 10);
assert.equal(ACCESSORIES.length, 5);

// ---------- CT engine features: If-Else (t4-4), Dual Functions A & B (t3-4), Block Reorder ----------
{
  const fwd = (): Block => ({ type: 'forward' });
  const right = (): Block => ({ type: 'right' });
  const rep = (times: number, body: Block[]): Block => ({ type: 'repeat', times, body });

  // t4-0: Intro If (Fase F)
  const c40 = findChallengeById('t4-0');
  assert.ok(c40 && c40.kind === 'grid');
  const prog40: Block[] = [{ type: 'if', cond: 'ahead-gem', body: [fwd()] }, fwd()];
  const res40 = runProgram(c40.level, prog40, {});
  assert.equal(res40.success, true, 't4-0 intro if solvable');
  assert.equal(totalProgramBlocks(prog40, {}), c40.level.optimal, 't4-0 matches optimal');

  const c44 = findChallengeById('t4-4');
  assert.ok(c44 && c44.kind === 'grid');
  const prog44: Block[] = [
    rep(6, [{ type: 'if', cond: 'ahead-wall', body: [right()], elseBody: [fwd()] }]),
  ];
  const res44 = runProgram(c44.level, prog44, {});
  assert.equal(res44.success, true, 't4-4 if-else solvable');
  assert.equal(res44.collided, false);
  const blocks44 = totalProgramBlocks(prog44, {});
  assert.equal(blocks44, c44.level.optimal, 't4-4 matches optimal');
  assert.equal(starsFor(c44.level, blocks44), 3);

  const c34 = findChallengeById('t3-4');
  assert.ok(c34 && c34.kind === 'grid');
  const prog34: Block[] = [{ type: 'call', fn: 'A' }, { type: 'call', fn: 'B' }, { type: 'call', fn: 'B' }];
  const fns34 = { A: [fwd(), fwd()], B: [right(), fwd(), fwd()] };
  const res34 = runProgram(c34.level, prog34, fns34);
  assert.equal(res34.success, true, 't3-4 dual functions solvable');
  assert.equal(res34.collided, false);
  const blocks34 = totalProgramBlocks(prog34, fns34);
  assert.equal(blocks34, c34.level.optimal, 't3-4 matches optimal');
  assert.equal(starsFor(c34.level, blocks34), 3);

  const seq: Block[] = [fwd(), right(), { type: 'left' }];
  const moved = moveBlockAt(seq, [1], -1);
  assert.equal(moved[0].type, 'right');
  assert.equal(moved[1].type, 'forward');
}

// Balance & Measure helpers sanity
{
  const b = ALL_CHALLENGES.find((c) => c.id === 'b-5');
  assert.ok(b && b.kind === 'balance');
  assert.equal(evalBalance(b, [7]).balanced, true);
  assert.equal(evalBalance(b, [6]).balanced, false);

  const meas = findChallengeById('m-2');
  assert.ok(meas && meas.kind === 'mathdata' && meas.subMode === 'measure');
  assert.equal(canReachMeasure(meas), true);
}

// ---------- Generators across ALL 7 focused Math/Logic/CT families ----------
const DIFFS = [760, 980, 1180, 1380];
const SEEDS = [1, 7, 42];
let generated = 0;
for (const d of DIFFS) {
  for (const s of SEEDS) {
    const list: Challenge[] = [
      generateBalanceChallenge(d, s),
      generatePatternChallenge(d, s),
      generateLogicChallenge(d, s),
      generateGridChallenge(d, s),
      generateConditionalChallenge(d, s),
      generateFractionChallenge(d, s),
      generateMeasureChallenge(d, s),
      generateChartChallenge(d, s),
    ];
    for (const c of list) {
      const errs = validateChallenge(c);
      assert.equal(errs.length, 0, `${c.id}: ${errs.join('; ')}`);
      generated++;
    }
    const grid = generateGridChallenge(d, s);
    assert.ok(grid.level.optimal >= 1);
    assert.deepEqual(generateGridChallenge(d, s).level, grid.level);
    const cond = generateConditionalChallenge(d, s);
    assert.equal(cond.skill, 'conditionals');
    assert.ok(cond.level.palette.includes('if') || cond.level.palette.includes('ifelse'));
    assert.equal(runProgram(cond.level, [], {}).success, false, 'empty program never wins conditional');
  }
}
assert.equal(generated, 96);

// Wider fuzz: 200 seeds x 7 difficulties
for (let seed = 100; seed < 300; seed++) {
  for (const d of [720, 880, 1010, 1150, 1250, 1320, 1450]) {
    for (const c of [
      generateBalanceChallenge(d, seed),
      generatePatternChallenge(d, seed),
      generateLogicChallenge(d, seed),
      generateFractionChallenge(d, seed),
      generateMeasureChallenge(d, seed),
      generateChartChallenge(d, seed),
    ]) {
      const errs = validateChallenge(c);
      assert.equal(errs.length, 0, `${c.id}: ${errs.join('; ')}`);
    }
    const g = generateGridChallenge(d, seed);
    const probe = runProgram(g.level, [], {});
    assert.equal(probe.success, false, 'empty program never wins a generated grid');
  }
}

// ---------- Adaptive engine (4 sharp pillars) & Problem Solving habits ----------
{
  const sig = (over: Partial<AttemptSignal>): AttemptSignal => ({
    challengeId: 'x',
    skill: 'pattern',
    difficulty: 900,
    success: true,
    attempts: 1,
    hintsUsed: 0,
    stars: 3,
    activeMs: 1000,
    ...over,
  });

  assert.equal(DOMAINS.length, 4, 'four sharp pillars (ct, pattern, math, logic)');
  assert.ok(Math.abs(expectedSuccess(1000, 1000) - 0.5) < 1e-9);

  const p = createDefaultProfile();
  const win = recordAttempt(p, sig({ usedStep: true, attempts: 2 }));
  assert.ok(win.ratingDelta > 0);
  assert.equal(win.profile.habits.stepUsed, 1);
  assert.equal(win.profile.habits.selfRecovered, 1);
  assert.equal(win.profile.habits.optimalWins, 1);

  const q = createDefaultProfile();
  const f1 = recordAttempt(q, sig({ success: false, stars: 0 }));
  const f2 = recordAttempt(f1.profile, sig({ success: false, stars: 0, attempts: 2 }));
  assert.equal(f2.guardrail, 'scaffold');
  const f3 = recordAttempt(f2.profile, sig({ success: false, stars: 0, attempts: 3 }));
  assert.equal(f3.guardrail, 'bridge');
  assert.ok(pickTargetDifficulty(f3.profile, 'pattern') < pickTargetDifficulty(createDefaultProfile(), 'pattern'));

  const s = createDefaultProfile();
  let last = recordAttempt(s, sig({}));
  for (let i = 0; i < 3; i++) last = recordAttempt(last.profile, sig({}));
  assert.equal(last.guardrail, 'stretch');
  assert.ok(last.profile.badges.includes('streak-3'));

  const kinds = new Set<string>();
  const skills = new Set<string>();
  let ap = createDefaultProfile();
  for (let i = 0; i < 24; i++) {
    const ch = generateAdaptiveChallenge(ap, { seed: i + 1 });
    assert.equal(validateChallenge(ch).length, 0, `${ch.id} valid`);
    assert.equal(ch.isAdaptive, true);
    kinds.add(ch.kind);
    skills.add(ch.skill);
    ap = recordAttempt(ap, sig({ skill: ch.skill, challengeId: ch.id, difficulty: ch.difficulty })).profile;
  }
  assert.equal(kinds.size, 5, 'adaptive loop covers grid, pattern, balance, mathdata, logic');
  assert.ok(skills.has('conditionals'), 'adaptive loop includes conditionals (percabangan)');

  assert.equal(domainRating(createDefaultProfile(), 'math'), 860);
  assert.equal(ratingToRank(1350).phase, 'C');
  assert.equal(pickNextAdaptiveSkill(createDefaultProfile(), ['math-fraction']), 'math-fraction');

  const placed = applyPlacement(createDefaultProfile(), [
    { skill: 'pattern', difficulty: 1000, success: true },
    { skill: 'math-balance', difficulty: 1180, success: true },
    { skill: 'math-measure', difficulty: 1160, success: true },
    { skill: 'logic', difficulty: 1340, success: false },
  ]);
  assert.equal(placed.placementDone, true);
  assert.equal(placed.skills['math-measure'].rating, 1200);

  // Regression: NO 2-game ping-pong even when only 2 skills have 0 attempts (e.g. chart & measure)
  let skewed = createDefaultProfile();
  for (const s of Object.keys(skewed.skills) as (keyof typeof skewed.skills)[]) {
    if (s !== 'math-measure' && s !== 'data-chart') {
      skewed.skills[s] = { ...skewed.skills[s], attempts: 8, solved: 7, rating: 1020 };
    }
  }
  // 1) Repeatedly entering & exiting adaptive mode without finishing still rotates across many skills
  const previewSkills: string[] = [];
  let previewProf = skewed;
  for (let i = 0; i < 8; i++) {
    const ch = generateAdaptiveChallenge(previewProf, { seed: 500 + i });
    previewSkills.push(ch.skill);
    previewProf = noteAdaptiveServed(previewProf, ch.skill);
  }
  assert.ok(
    new Set(previewSkills).size >= 6,
    `expected >= 6 distinct skills across 8 adaptive starts (no ping-pong), got ${previewSkills.join(', ')}`,
  );
  // 2) Completing 5 adaptive rounds with 3 stars rotates skills AND ramps difficulty up!
  let rampProf = createDefaultProfile();
  const rampDiffs: number[] = [];
  const rampSkills: string[] = [];
  for (let i = 0; i < 6; i++) {
    const ch = generateAdaptiveChallenge(rampProf, { seed: 900 + i });
    rampDiffs.push(ch.difficulty);
    rampSkills.push(ch.skill);
    rampProf = noteAdaptiveServed(rampProf, ch.skill);
    rampProf = recordAttempt(
      rampProf,
      sig({ skill: ch.skill, challengeId: ch.id, difficulty: ch.difficulty, stars: 3 }),
    ).profile;
  }
  assert.equal(
    new Set(rampSkills).size,
    6,
    `6 consecutive adaptive rounds must be 6 distinct skills, got ${rampSkills.join(', ')}`,
  );
  assert.ok(
    rampDiffs[5] >= rampDiffs[0] + 150,
    `adaptive difficulty should visibly scale up across wins: ${rampDiffs.join(' -> ')}`,
  );
}

// ---------- Multi-case session engine: ALL 56 levels x first play + replay ----------
{
  let totalCasesChecked = 0;
  let freshReplays = 0;
  for (const c of ALL_CHALLENGES) {
    const expectedLen = sessionSizeFor(c);
    assert.ok(expectedLen >= 2 && expectedLen <= 6, `${c.id} has 2..6 cases`);

    const s0 = buildLevelSession(c, 0);
    const s1 = buildLevelSession(c, 1);
    assert.equal(s0.length, expectedLen, `${c.id} session 0 length`);
    assert.equal(s1.length, expectedLen, `${c.id} session 1 length`);
    assert.equal(s0[0].id, c.id, `${c.id} first play starts with curated intro`);

    for (const v of [...s0, ...s1]) {
      const errs = validateChallenge(v);
      assert.equal(errs.length, 0, `${c.id} variant ${v.id}: ${errs.join('; ')}`);
      assert.equal(
        mechanicOf(v),
        mechanicOf(c),
        `${c.id} variant kept same mechanic (${mechanicOf(v)} === ${mechanicOf(c)})`,
      );
      totalCasesChecked++;
    }

    const sig0 = s0.map(caseSignature).join('|');
    const sig1 = s1.map(caseSignature).join('|');
    if (sig0 !== sig1) freshReplays++;
  }
  assert.ok(totalCasesChecked >= 400, `checked ${totalCasesChecked} generated session cases`);
  assert.ok(freshReplays >= 50, `expected fresh replay variety, got ${freshReplays}/${ALL_CHALLENGES.length}`);
}

console.log('v2 checks passed');
