// Core block-program evaluator. Pure TS, no runtime deps, runnable in browser or Node.

export type Dir = 0 | 1 | 2 | 3; // 0 up, 1 right, 2 down, 3 left
export type Phase = 'TK' | 'SD1' | 'SD2';
export type FunctionName = 'A' | 'B';
export type PaletteKind = 'forward' | 'left' | 'right' | 'repeat' | 'if' | 'ifelse' | 'callA' | 'callB';
export type Condition = 'ahead-wall' | 'ahead-gem' | 'ahead-goal';

export interface Pos {
  x: number;
  y: number;
}

/** Program is a tree: loops/ifs contain nested bodies, calls reference a function. */
export type Block =
  | { type: 'forward' }
  | { type: 'left' }
  | { type: 'right' }
  | { type: 'repeat'; times: number; body: Block[] }
  | { type: 'if'; cond: Condition; body: Block[]; elseBody?: Block[] }
  | { type: 'call'; fn: FunctionName };

export type FunctionTable = Partial<Record<FunctionName, Block[]>>;

export interface Level {
  id: string;
  topicId: string;
  title: string;
  phase: Phase;
  width: number;
  height: number;
  start: Pos & { dir: Dir };
  goal: Pos;
  walls: Pos[];
  gems: Pos[];
  palette: PaletteKind[];
  functions?: FunctionName[];
  conditions?: Condition[];
  prefilled?: Block[];
  prefilledFunctions?: FunctionTable;
  optimal: number;
  intro: string;
  hint: string;
}

export interface RobotState {
  x: number;
  y: number;
  dir: Dir;
}

export interface Step {
  state: RobotState;
  path: number[]; // tree path of the block that produced this state
}

export interface RunResult {
  steps: Step[];
  collided: boolean;
  success: boolean;
  gemsLeft: number;
  failPath: number[] | null;
}

const STEP: ReadonlyArray<readonly [number, number]> = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

const key = (p: Pos) => `${p.x},${p.y}`;
const MAX_STEPS = 5000;
const MAX_CALL_DEPTH = 16;

interface Sim {
  level: Level;
  functions: FunctionTable;
  x: number;
  y: number;
  dir: Dir;
  walls: Set<string>;
  gems: Set<string>;
  steps: Step[];
  collided: boolean;
  failPath: number[] | null;
  budget: number;
  callDepth: number;
}

function pushStep(sim: Sim, path: number[]) {
  sim.steps.push({ state: { x: sim.x, y: sim.y, dir: sim.dir }, path });
}

function ahead(sim: Sim): { nx: number; ny: number; oob: boolean } {
  const [dx, dy] = STEP[sim.dir];
  const nx = sim.x + dx;
  const ny = sim.y + dy;
  const oob = nx < 0 || ny < 0 || nx >= sim.level.width || ny >= sim.level.height;
  return { nx, ny, oob };
}

function evalCond(sim: Sim, cond: Condition): boolean {
  const { nx, ny, oob } = ahead(sim);
  if (cond === 'ahead-wall') return oob || sim.walls.has(`${nx},${ny}`);
  if (cond === 'ahead-gem') return !oob && sim.gems.has(`${nx},${ny}`);
  if (cond === 'ahead-goal') return !oob && nx === sim.level.goal.x && ny === sim.level.goal.y;
  return false;
}

function execBlocks(sim: Sim, blocks: Block[], prefix: number[]) {
  for (let i = 0; i < blocks.length; i++) {
    if (sim.collided) return;
    if (sim.budget <= 0) {
      sim.collided = true;
      sim.failPath = [...prefix, i];
      return;
    }
    sim.budget -= 1;
    execBlock(sim, blocks[i], [...prefix, i]);
  }
}

function execBlock(sim: Sim, block: Block, path: number[]) {
  switch (block.type) {
    case 'left': {
      sim.dir = ((sim.dir + 3) % 4) as Dir;
      pushStep(sim, path);
      break;
    }
    case 'right': {
      sim.dir = ((sim.dir + 1) % 4) as Dir;
      pushStep(sim, path);
      break;
    }
    case 'forward': {
      const { nx, ny, oob } = ahead(sim);
      if (oob || sim.walls.has(`${nx},${ny}`)) {
        sim.collided = true;
        sim.failPath = path;
        return;
      }
      sim.x = nx;
      sim.y = ny;
      sim.gems.delete(`${nx},${ny}`);
      pushStep(sim, path);
      break;
    }
    case 'repeat': {
      const times = Math.max(0, Math.min(block.times, 50));
      for (let k = 0; k < times && !sim.collided; k++) {
        execBlocks(sim, block.body, path);
      }
      break;
    }
    case 'if': {
      if (evalCond(sim, block.cond)) execBlocks(sim, block.body, path);
      else if (block.elseBody) execBlocks(sim, block.elseBody, [...path, -1]);
      break;
    }
    case 'call': {
      const fn = sim.functions[block.fn];
      // ponytail: undefined function = no-op (kid hasn't filled it yet)
      if (!fn) return;
      if (sim.callDepth >= MAX_CALL_DEPTH) {
        sim.collided = true;
        sim.failPath = path;
        return;
      }
      sim.callDepth += 1;
      execBlocks(sim, fn, path);
      sim.callDepth -= 1;
      break;
    }
  }
}

export function runProgram(
  level: Level,
  program: Block[],
  functions: FunctionTable = {},
): RunResult {
  const sim: Sim = {
    level,
    functions,
    x: level.start.x,
    y: level.start.y,
    dir: level.start.dir,
    walls: new Set(level.walls.map(key)),
    gems: new Set(level.gems.map(key)),
    steps: [{ state: { x: level.start.x, y: level.start.y, dir: level.start.dir }, path: [] }],
    collided: false,
    failPath: null,
    budget: MAX_STEPS,
    callDepth: 0,
  };
  execBlocks(sim, program, []);
  const success =
    !sim.collided && sim.x === level.goal.x && sim.y === level.goal.y && sim.gems.size === 0;
  return {
    steps: sim.steps,
    collided: sim.collided,
    success,
    gemsLeft: sim.gems.size,
    failPath: sim.failPath,
  };
}

/** 3 stars = optimal or fewer blocks; 2 = within +2; else 1. */
export function starsFor(level: Level, blockCount: number): number {
  if (blockCount <= level.optimal) return 3;
  if (blockCount <= level.optimal + 2) return 2;
  return 1;
}