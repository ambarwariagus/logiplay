import type { Block, Condition, FunctionTable } from './engine.ts';

/** Total blocks, counting nested bodies, else-bodies, and every function body once. */
export function countBlocks(blocks: Block[]): number {
  let n = 0;
  for (const b of blocks) {
    n += 1;
    if (b.type === 'repeat' || b.type === 'if') n += countBlocks(b.body);
    if (b.type === 'if' && b.elseBody) n += countBlocks(b.elseBody);
  }
  return n;
}

export function totalProgramBlocks(program: Block[], functions: FunctionTable): number {
  let n = countBlocks(program);
  for (const body of Object.values(functions)) n += countBlocks(body ?? []);
  return n;
}

export function isContainer(b: Block): b is Extract<Block, { type: 'repeat' | 'if' }> {
  return b.type === 'repeat' || b.type === 'if';
}

/**
 * Returns the body list of the container at `path`, or the root list for `[]`.
 * Convention: a path step of `-1` immediately following an `if` block index addresses `elseBody`.
 */
export function getContainer(blocks: Block[], path: number[]): Block[] | null {
  if (path.length === 0) return blocks;
  const [i, ...rest] = path;
  const b = blocks[i];
  if (!b || !isContainer(b)) return null;
  if (rest[0] === -1) {
    if (b.type !== 'if' || !b.elseBody) return null;
    const after = rest.slice(1);
    return after.length === 0 ? b.elseBody : getContainer(b.elseBody, after);
  }
  if (rest.length === 0) return b.body;
  return getContainer(b.body, rest);
}

export function addToContainer(blocks: Block[], path: number[], block: Block): Block[] {
  if (path.length === 0) return [...blocks, block];
  const [i, ...rest] = path;
  return blocks.map((b, idx) => {
    if (idx !== i || !isContainer(b)) return b;
    if (rest[0] === -1 && b.type === 'if' && b.elseBody) {
      return { ...b, elseBody: addToContainer(b.elseBody, rest.slice(1), block) };
    }
    return { ...b, body: addToContainer(b.body, rest, block) };
  });
}

export function removeBlockAt(blocks: Block[], path: number[]): Block[] {
  const [i, ...rest] = path;
  if (rest.length === 0) return blocks.filter((_, idx) => idx !== i);
  return blocks.map((b, idx) => {
    if (idx !== i || !isContainer(b)) return b;
    if (rest[0] === -1 && b.type === 'if' && b.elseBody) {
      return { ...b, elseBody: removeBlockAt(b.elseBody, rest.slice(1)) };
    }
    return { ...b, body: removeBlockAt(b.body, rest) };
  });
}

/** Reorders a block within its sibling list by moving it up (-1) or down (+1). */
export function moveBlockAt(blocks: Block[], path: number[], delta: -1 | 1): Block[] {
  const [i, ...rest] = path;
  if (rest.length === 0) {
    const target = i + delta;
    if (target < 0 || target >= blocks.length) return blocks;
    const copy = [...blocks];
    [copy[i], copy[target]] = [copy[target], copy[i]];
    return copy;
  }
  return blocks.map((b, idx) => {
    if (idx !== i || !isContainer(b)) return b;
    if (rest[0] === -1 && b.type === 'if' && b.elseBody) {
      return { ...b, elseBody: moveBlockAt(b.elseBody, rest.slice(1), delta) };
    }
    return { ...b, body: moveBlockAt(b.body, rest, delta) };
  });
}

export function setRepeatTimes(blocks: Block[], path: number[], times: number): Block[] {
  const [i, ...rest] = path;
  const clamped = Math.max(1, Math.min(50, times));
  return blocks.map((b, idx) => {
    if (idx !== i) return b;
    if (rest.length === 0 && b.type === 'repeat') return { ...b, times: clamped };
    if (rest[0] === -1 && b.type === 'if' && b.elseBody) {
      return { ...b, elseBody: setRepeatTimes(b.elseBody, rest.slice(1), times) };
    }
    if (isContainer(b)) return { ...b, body: setRepeatTimes(b.body, rest, times) };
    return b;
  });
}

export function setCondition(
  blocks: Block[],
  path: number[],
  cond: Condition,
): Block[] {
  const [i, ...rest] = path;
  return blocks.map((b, idx) => {
    if (idx !== i) return b;
    if (rest.length === 0 && b.type === 'if') return { ...b, cond };
    if (rest[0] === -1 && b.type === 'if' && b.elseBody) {
      return { ...b, elseBody: setCondition(b.elseBody, rest.slice(1), cond) };
    }
    if (isContainer(b)) return { ...b, body: setCondition(b.body, rest, cond) };
    return b;
  });
}
