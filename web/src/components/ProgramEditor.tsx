import type { ReactNode } from 'react';
import { useState } from 'react';
import type { Block, Condition, FunctionName, FunctionTable, Level, PaletteKind } from '../game/engine.ts';
import { BLOCK_META, blockMeta } from '../game/blocks.ts';
import {
  addToContainer,
  getContainer,
  isContainer,
  moveBlockAt,
  removeBlockAt,
  setCondition,
  setRepeatTimes,
} from '../game/program.ts';

const COND_TEXT: Record<Condition, string> = {
  'ahead-wall': 'ada tembok',
  'ahead-gem': 'ada permata',
  'ahead-goal': 'ada tujuan',
};

function makeBlock(kind: PaletteKind, defaultCond: Condition): Block {
  switch (kind) {
    case 'forward':
      return { type: 'forward' };
    case 'left':
      return { type: 'left' };
    case 'right':
      return { type: 'right' };
    case 'repeat':
      return { type: 'repeat', times: 3, body: [] };
    case 'if':
      return { type: 'if', cond: defaultCond, body: [] };
    case 'ifelse':
      return { type: 'if', cond: defaultCond, body: [], elseBody: [] };
    case 'callA':
      return { type: 'call', fn: 'A' };
    case 'callB':
      return { type: 'call', fn: 'B' };
  }
}

interface Props {
  level: Level;
  program: Block[];
  functions: FunctionTable;
  activePath: number[];
  /** Path of the block that caused the last failure (highlighted so the child can debug). */
  failPath?: number[] | null;
  /** Gently pulse the first palette block + ghost hand (onboarding / idle nudge). */
  pulsePalette?: boolean;
  onChange: (program: Block[], functions: FunctionTable) => void;
  onInteract: () => void;
}

export default function ProgramEditor({
  level,
  program,
  functions,
  activePath,
  failPath = null,
  pulsePalette = false,
  onChange,
  onInteract,
}: Props) {
  const [tab, setTab] = useState<'main' | FunctionName>('main');
  const [focus, setFocus] = useState<number[]>([]);
  const [dragPath, setDragPath] = useState<number[] | null>(null);

  const hasFunctions = !!level.functions?.length;
  const list = tab === 'main' ? program : (functions[tab] ?? []);
  const effFocus = getContainer(list, focus) ? focus : [];
  const defaultCond: Condition = level.conditions?.[0] ?? 'ahead-gem';

  function updateList(next: Block[]) {
    if (tab === 'main') onChange(next, functions);
    else onChange(program, { ...functions, [tab]: next });
  }

  function add(kind: PaletteKind) {
    onInteract();
    updateList(addToContainer(list, effFocus, makeBlock(kind, defaultCond)));
  }

  function remove(path: number[]) {
    onInteract();
    const next = removeBlockAt(list, path);
    updateList(next);
    if (!getContainer(next, focus)) setFocus([]);
  }

  function move(path: number[], delta: -1 | 1) {
    onInteract();
    const next = moveBlockAt(list, path, delta);
    updateList(next);
  }

  function times(path: number[], delta: number) {
    onInteract();
    const parent = getContainer(list, path.slice(0, -1));
    const block = parent?.[path[path.length - 1]];
    if (!block || block.type !== 'repeat') return;
    updateList(setRepeatTimes(list, path, block.times + delta));
  }

  function cycleCond(path: number[], current: Condition) {
    onInteract();
    const allowed = level.conditions ?? ['ahead-gem'];
    const next = allowed[(allowed.indexOf(current) + 1) % allowed.length];
    updateList(setCondition(list, path, next));
  }

  const activeKey = activePath.join('.');
  const failKey = failPath ? failPath.join('.') : null;
  const focusKey = effFocus.join('.');

  function kindClass(b: Block): string {
    if (b.type === 'call') return `kind-call${b.fn}`;
    if (b.type === 'if' && b.elseBody !== undefined) return 'kind-ifelse';
    return `kind-${b.type}`;
  }

  function sameParent(a: number[], b: number[]): boolean {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length - 1; i++) if (a[i] !== b[i]) return false;
    return true;
  }

  function handleDrop(targetPath: number[]) {
    if (!dragPath || !sameParent(dragPath, targetPath)) {
      setDragPath(null);
      return;
    }
    const from = dragPath[dragPath.length - 1];
    const to = targetPath[targetPath.length - 1];
    let cur = list;
    let curIdx = from;
    const step: -1 | 1 = to > from ? 1 : -1;
    while (curIdx !== to) {
      cur = moveBlockAt(cur, [...targetPath.slice(0, -1), curIdx], step);
      curIdx += step;
    }
    onInteract();
    updateList(cur);
    setDragPath(null);
  }

  function renderList(items: Block[], prefix: number[], depth: number): ReactNode {
    if (items.length === 0) {
      return <div className="empty-slot">kosong — ketuk blok di bawah 👇</div>;
    }
    return items.map((b, i) => {
      const path = [...prefix, i];
      const key = path.join('.');
      const container = isContainer(b);
      const hasElse = b.type === 'if' && b.elseBody !== undefined;
      const elsePath = [...path, -1];
      const elseKey = elsePath.join('.');
      const focused = container && key === focusKey;
      const elseFocused = hasElse && elseKey === focusKey;

      return (
        <div
          className={`node ${kindClass(b)}${key === activeKey ? ' active-node' : ''}${focused ? ' focused-node' : ''}${key === failKey ? ' fail-node' : ''}`}
          key={key}
          style={{ marginLeft: depth * 10 }}
          draggable
          onDragStart={(e) => {
            e.stopPropagation();
            setDragPath(path);
          }}
          onDragOver={(e) => {
            if (dragPath && sameParent(dragPath, path)) e.preventDefault();
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            handleDrop(path);
          }}
        >
          <div className="node-head">
            <span className="node-icon">{blockMeta(b).icon}</span>
            <span className="node-label">{blockMeta(b).label}</span>
            {b.type === 'repeat' && (
              <span className="stepper">
                <button onClick={() => times(path, -1)} aria-label="Kurangi ulangan">−</button>
                <span className="times">{b.times}×</span>
                <button onClick={() => times(path, 1)} aria-label="Tambah ulangan">+</button>
              </span>
            )}
            {b.type === 'if' && (
              <button className="cond" onClick={() => cycleCond(path, b.cond)}>
                di depan: {COND_TEXT[b.cond]}
              </button>
            )}
            {container && (
              <button
                className={focused ? 'focus-btn on' : 'focus-btn'}
                onClick={() => setFocus(path)}
                aria-label="Isi blok ini"
              >
                {hasElse ? '＋ Maka' : '＋ isi'}
              </button>
            )}
            <span className="node-actions">
              {i > 0 && (
                <button
                  className="mini-btn"
                  onClick={() => move(path, -1)}
                  aria-label="Geser blok ke atas"
                >
                  ⬆
                </button>
              )}
              {i < items.length - 1 && (
                <button
                  className="mini-btn"
                  onClick={() => move(path, 1)}
                  aria-label="Geser blok ke bawah"
                >
                  ⬇
                </button>
              )}
              <button className="del-btn" onClick={() => remove(path)} aria-label="Hapus blok">
                ✕
              </button>
            </span>
          </div>

          {container && (
            <div className="children">{renderList(b.body, path, depth + 1)}</div>
          )}

          {hasElse && b.elseBody && (
            <div className={elseFocused ? 'else-branch focused-else' : 'else-branch'}>
              <div className="else-head">
                <span className="else-label">↪ Selain itu:</span>
                <button
                  className={elseFocused ? 'focus-btn on' : 'focus-btn'}
                  onClick={() => setFocus(elsePath)}
                  aria-label="Isi cabang selain itu"
                >
                  ＋ Selain itu
                </button>
              </div>
              <div className="children">{renderList(b.elseBody, elsePath, depth + 1)}</div>
            </div>
          )}
        </div>
      );
    });
  }

  return (
    <div className="editor">
      {hasFunctions && (
        <div className="tabs">
          <button
            className={tab === 'main' ? 'tab on' : 'tab'}
            onClick={() => {
              setTab('main');
              setFocus([]);
            }}
          >
            Utama
          </button>
          {level.functions!.map((fn) => (
            <button
              key={fn}
              className={tab === fn ? 'tab on' : 'tab'}
              onClick={() => {
                setTab(fn);
                setFocus([]);
              }}
            >
              Paket {fn}
            </button>
          ))}
        </div>
      )}

      <div className="breadcrumb">
        <span>
          {tab === 'main' ? 'Utama' : `Paket ${tab}`}
          {effFocus.length > 0 && (effFocus[effFocus.length - 1] === -1 ? ' → Selain itu' : ' → Di dalam blok')}
        </span>
        {effFocus.length > 0 && (
          <button
            className="link-btn"
            onClick={() =>
              setFocus(
                effFocus[effFocus.length - 1] === -1
                  ? effFocus.slice(0, -2)
                  : effFocus.slice(0, -1),
              )
            }
          >
            ⬆ keluar
          </button>
        )}
      </div>

      <div className="program">{renderList(list, [], 0)}</div>

      <div className="palette">
        {level.palette.map((kind, idx) => (
          <button
            key={kind}
            className={`block-btn kind-${kind}${pulsePalette && idx === 0 ? ' pulse' : ''}`}
            onClick={() => add(kind)}
            aria-label={`Tambah blok ${BLOCK_META[kind].label}`}
          >
            <span className="block-icon">{BLOCK_META[kind].icon}</span>
            <span className="block-label">{BLOCK_META[kind].label}</span>
            {pulsePalette && idx === 0 && (
              <span className="ghost-hand" aria-hidden="true">
                👆
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
