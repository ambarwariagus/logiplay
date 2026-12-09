import assert from 'node:assert';
import type { Block, Condition, FunctionTable } from './engine.ts';
import { runProgram, starsFor } from './engine.ts';
import { LEVELS } from './levels.ts';
import { totalProgramBlocks } from './program.ts';

const fwd = (): Block => ({ type: 'forward' });
const right = (): Block => ({ type: 'right' });
const rep = (times: number, body: Block[]): Block => ({ type: 'repeat', times, body });
const iff = (cond: Condition, body: Block[]): Block => ({ type: 'if', cond, body });
const callA: Block = { type: 'call', fn: 'A' };

interface Solution {
  program: Block[];
  functions?: FunctionTable;
}

// Every MVP level must solve at its optimal block count => 3 stars.
const SOLUTIONS: Record<string, Solution> = {
  't1-1': { program: [fwd(), fwd(), fwd()] },
  't1-2': { program: [fwd(), fwd(), fwd()] },
  't1-3': { program: [fwd(), fwd(), right(), fwd(), fwd()] },
  't1-4': { program: [fwd(), fwd(), fwd(), right(), fwd(), fwd()] },
  't1-5': {
    program: [fwd(), fwd(), fwd(), fwd(), right(), fwd(), fwd(), fwd(), fwd()],
  },
  't2-1': { program: [rep(4, [fwd()])] },
  't2-2': { program: [rep(4, [fwd()])] },
  't2-3': { program: [rep(2, [fwd()]), right(), rep(2, [fwd()])] },
  't2-4': { program: [rep(3, [fwd()]), right(), rep(3, [fwd()])] },
  't3-1': { program: [callA, callA], functions: { A: [fwd(), fwd()] } },
  't3-2': { program: [callA, right(), callA], functions: { A: [fwd(), fwd()] } },
  't3-3': { program: [callA, callA], functions: { A: [fwd(), fwd(), right()] } },
  't4-1': { program: [rep(4, [iff('ahead-gem', [fwd()])])] },
  't4-2': { program: [rep(5, [iff('ahead-wall', [right()]), fwd()])] },
  't4-3': {
    program: [
      rep(3, [iff('ahead-gem', [fwd()])]),
      iff('ahead-wall', [right()]),
      fwd(),
      fwd(),
    ],
  },
  't5-1': { program: [fwd(), fwd(), fwd()] },
  't5-2': { program: [fwd(), fwd(), fwd()] },
  't5-3': { program: [rep(4, [fwd()])] },
};

for (const level of LEVELS) {
  const sol = SOLUTIONS[level.id];
  assert.ok(sol, `missing solution for ${level.id}`);
  const res = runProgram(level, sol.program, sol.functions ?? {});
  assert.equal(res.success, true, `${level.id} should be solvable`);
  assert.equal(res.collided, false, `${level.id} should not collide`);
  const total = totalProgramBlocks(sol.program, sol.functions ?? {});
  assert.equal(total, level.optimal, `${level.id} solution should equal optimal`);
  assert.equal(starsFor(level, total), 3, `${level.id} optimal should give 3 stars`);

  // Debugging levels must start broken.
  if (level.prefilled) {
    const broken = runProgram(level, level.prefilled, level.prefilledFunctions ?? {});
    assert.equal(broken.success, false, `${level.id} prefilled program should fail`);
  }
}

// Loops actually repeat: a loop of 4 equals 4 forward steps.
const l21 = LEVELS.find((l) => l.id === 't2-1')!;
const looped = runProgram(l21, [rep(4, [fwd()])]);
assert.equal(looped.success, true);
assert.equal(looped.steps.length, 5); // start + 4 moves

// Collision still fails a level.
const l11 = LEVELS.find((l) => l.id === 't1-1')!;
const over = runProgram(l11, [fwd(), fwd(), fwd(), fwd(), fwd()]);
assert.equal(over.success, false);
assert.equal(over.collided, true);
assert.equal(starsFor(l11, 5), 2);

// Undefined function is a safe no-op, not a crash.
assert.doesNotThrow(() => runProgram(l11, [callA], {}));

// Nested block counting.
assert.equal(totalProgramBlocks([rep(2, [rep(2, [fwd()])])], {}), 3);

console.log('engine checks passed');