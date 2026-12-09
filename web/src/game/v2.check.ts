import assert from 'node:assert';
import { LEVELS } from './levels.ts';
import { runProgram } from './engine.ts';
import {
  ACCESSORIES,
  ALL_CHALLENGES,
  BADGES,
  PLACEMENT_CHALLENGES,
  WORLDS,
  findChallengeById,
} from './adventure.ts';
import {
  applyPlacement,
  createDefaultProfile,
  domainRating,
  expectedSuccess,
  pickNextAdaptiveSkill,
  pickTargetDifficulty,
  ratingToRank,
  recordAttempt,
} from './adaptive.ts';
import type { AttemptSignal } from './adaptive.ts';
import {
  generateAdaptiveChallenge,
  generateBalanceChallenge,
  generateGridChallenge,
  generateLogicChallenge,
  generatePatternChallenge,
} from './generator.ts';
import { evalBalance, validateChallenge } from './types.ts';
import type { Challenge } from './types.ts';

// ---------- Curated catalogue ----------
assert.equal(WORLDS.length, 6, 'six worlds');
assert.equal(ALL_CHALLENGES.length, 33, 'thirty-three curated challenges');
const ids = new Set(ALL_CHALLENGES.map((c) => c.id));
assert.equal(ids.size, ALL_CHALLENGES.length, 'unique challenge ids');
for (const l of LEVELS) assert.ok(ids.has(l.id), `legacy level ${l.id} kept in a world`);

for (const w of WORLDS) {
  assert.ok(w.challenges.length >= 3, `${w.id} has levels`);
  assert.ok(w.challenges[w.challenges.length - 1].isBoss, `${w.id} ends with a boss`);
  for (const c of w.challenges) {
    assert.equal(validateChallenge(c).length, 0, `${c.id}: ${validateChallenge(c).join('; ')}`);
    assert.ok(c.difficulty >= 700 && c.difficulty <= 1480, `${c.id} difficulty in range`);
    if (c.kind === 'grid') assert.ok(LEVELS.includes(c.level), `${c.id} wraps a real level`);
  }
}
for (const c of PLACEMENT_CHALLENGES) {
  assert.equal(validateChallenge(c).length, 0, `${c.id}: ${validateChallenge(c).join('; ')}`);
}
assert.equal(PLACEMENT_CHALLENGES.length, 3);
assert.equal(findChallengeById('b-3')?.kind, 'balance');
assert.equal(BADGES.length, 8);
assert.equal(ACCESSORIES.length, 5);

// Balance math sanity.
{
  const b = ALL_CHALLENGES.find((c) => c.id === 'b-5');
  assert.ok(b && b.kind === 'balance');
  assert.equal(evalBalance(b, [7]).balanced, true);
  assert.equal(evalBalance(b, [6]).balanced, false);
  const m = ALL_CHALLENGES.find((c) => c.id === 'b-6');
  assert.ok(m && m.kind === 'balance');
  assert.equal(evalBalance(m, [7]).balanced, true);
}

// ---------- Generators ----------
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
    ];
    for (const c of list) {
      const errs = validateChallenge(c);
      assert.equal(errs.length, 0, `${c.id}: ${errs.join('; ')}`);
      generated++;
    }
    const grid = generateGridChallenge(d, s);
    assert.ok(grid.level.optimal >= 1);
    if (d >= 1100) assert.ok(grid.level.palette.includes('repeat'), 'B/C grids offer repeat');
    // Same seed => same level (determinism).
    assert.deepEqual(generateGridChallenge(d, s).level, grid.level);
    assert.deepEqual(generateBalanceChallenge(d, s), generateBalanceChallenge(d, s));
  }
}
assert.equal(generated, 48);

// Wider fuzz: many seeds must always give valid challenges.
for (let seed = 100; seed < 400; seed++) {
  for (const d of [720, 880, 1010, 1150, 1250, 1320, 1450]) {
    for (const c of [
      generateBalanceChallenge(d, seed),
      generatePatternChallenge(d, seed),
      generateLogicChallenge(d, seed),
    ]) {
      const errs = validateChallenge(c);
      assert.equal(errs.length, 0, `${c.id}: ${errs.join('; ')}`);
    }
    const g = generateGridChallenge(d, seed);
    const probe = runProgram(g.level, [], {});
    assert.equal(probe.success, false, 'empty program never wins a generated grid');
  }
}

// ---------- Adaptive engine ----------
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

  assert.ok(Math.abs(expectedSuccess(1000, 1000) - 0.5) < 1e-9);
  assert.ok(expectedSuccess(1200, 1000) > 0.7);

  let p = createDefaultProfile();
  const start = p.skills.pattern.rating;
  const win = recordAttempt(p, sig({}));
  assert.ok(win.ratingDelta > 0, 'success raises rating');
  assert.equal(win.newBadges.includes('first-win'), true);
  assert.equal(win.newBadges.includes('pattern-explorer'), true);
  assert.equal(win.guardrail, 'normal');
  p = win.profile;
  assert.equal(p.skills.pattern.rating, start + win.ratingDelta);

  // Failures: scaffold at 2, bridge at 3, rating falls.
  let q = createDefaultProfile();
  const f1 = recordAttempt(q, sig({ success: false, stars: 0 }));
  assert.ok(f1.ratingDelta < 0, 'failure lowers rating');
  assert.equal(f1.guardrail, 'normal');
  const f2 = recordAttempt(f1.profile, sig({ success: false, stars: 0, attempts: 2 }));
  assert.equal(f2.guardrail, 'scaffold');
  const f3 = recordAttempt(f2.profile, sig({ success: false, stars: 0, attempts: 3 }));
  assert.equal(f3.guardrail, 'bridge');
  assert.ok(
    pickTargetDifficulty(f3.profile, 'pattern') < pickTargetDifficulty(createDefaultProfile(), 'pattern'),
    'bridge lowers target difficulty',
  );
  assert.equal(pickTargetDifficulty(f3.profile, 'pattern', 'bridge') >= 700, true);

  // Streak => stretch, higher target.
  let s = createDefaultProfile();
  let last = recordAttempt(s, sig({}));
  for (let i = 0; i < 3; i++) last = recordAttempt(last.profile, sig({}));
  assert.equal(last.guardrail, 'stretch');
  assert.ok(last.newBadges.length >= 0);
  assert.ok(last.profile.badges.includes('streak-3'));
  assert.ok(last.profile.skills.pattern.rating > start);
  assert.ok(pickTargetDifficulty(last.profile, 'pattern') > last.profile.skills.pattern.rating - 120);

  // Hints reduce the gain.
  const clean = recordAttempt(createDefaultProfile(), sig({}));
  const hinted = recordAttempt(createDefaultProfile(), sig({ hintsUsed: 2, stars: 2 }));
  assert.ok(hinted.ratingDelta < clean.ratingDelta);

  // Ratings clamp.
  let big = createDefaultProfile();
  for (let i = 0; i < 80; i++) big = recordAttempt(big, sig({ difficulty: 1500 })).profile;
  assert.ok(big.skills.pattern.rating <= 1550);

  // Rank tiers.
  assert.equal(ratingToRank(800).phase, 'F');
  assert.equal(ratingToRank(1000).phase, 'A');
  assert.equal(ratingToRank(1200).phase, 'B');
  assert.equal(ratingToRank(1400).phase, 'C');
  assert.equal(ratingToRank(1400).icon, '🚀');

  // Rank-up flag.
  let rp = createDefaultProfile();
  rp = { ...rp, skills: { ...rp.skills, pattern: { ...rp.skills.pattern, rating: 915 } } };
  const up = recordAttempt(rp, sig({ difficulty: 1000 }));
  assert.equal(up.rankUp, true);

  // Domain rating + skill picker.
  assert.equal(domainRating(createDefaultProfile(), 'math'), 860);
  const prof = createDefaultProfile();
  prof.lastSkill = 'pattern';
  assert.notEqual(pickNextAdaptiveSkill(prof), 'pattern');
  assert.equal(pickNextAdaptiveSkill(prof, ['logic']), 'logic');

  // Placement.
  const placed = applyPlacement(createDefaultProfile(), [
    { skill: 'pattern', difficulty: 1000, success: true },
    { skill: 'math-balance', difficulty: 1180, success: true },
    { skill: 'logic', difficulty: 1340, success: false },
  ]);
  assert.equal(placed.placementDone, true);
  assert.equal(placed.skills.pattern.rating, 1040);
  assert.equal(placed.skills.logic.rating, 1220);
  assert.ok(placed.skills.sequencing.rating > 860);

  // Adaptive generation covers all four kinds and adapts to rating.
  const kinds = new Set<string>();
  let ap = createDefaultProfile();
  for (let i = 0; i < 12; i++) {
    const ch = generateAdaptiveChallenge(ap, { seed: i + 1 });
    assert.equal(validateChallenge(ch).length, 0, `${ch.id} valid`);
    assert.equal(ch.isAdaptive, true);
    kinds.add(ch.kind);
    ap = recordAttempt(ap, sig({ skill: ch.skill, challengeId: ch.id, difficulty: ch.difficulty })).profile;
  }
  assert.equal(kinds.size, 4, 'adaptive loop rotates through all mechanics');

  const strong = createDefaultProfile();
  for (const k of Object.keys(strong.skills) as (keyof typeof strong.skills)[]) strong.skills[k].rating = 1450;
  const hard = generateAdaptiveChallenge(strong, { skill: 'math-balance', seed: 5 });
  assert.equal(hard.curriculumPhase, 'C');
  const easy = generateAdaptiveChallenge(createDefaultProfile(), { skill: 'math-balance', seed: 5 });
  assert.equal(easy.curriculumPhase, 'F');
  const bridge = generateAdaptiveChallenge(strong, { skill: 'math-balance', seed: 5, override: 'bridge' });
  assert.ok(bridge.difficulty < hard.difficulty);
}

console.log('v2 checks passed');
