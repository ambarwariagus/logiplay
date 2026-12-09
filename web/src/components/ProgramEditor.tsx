import type { ReactNode } from 'react';
import { useState } from 'react';
import type { Block, Condition, FunctionName, FunctionTable, Level, PaletteKind } from '../game/engine.ts';
import { BLOCK_META, blockMeta } from '../game/blocks.ts';
import {
  addToContainer,
  getContainer,
  isContainer,
  removeBlockAt,
  setCondition,
  setRepeatTimes,
} from '../game/program.ts';

const COND_TEXT: Record<Condition, string> = {
  'ahead-wall': 'ada tembok',
  'ahead-gem': 'ada permata',
  'ahead-goal': 'ada tujuan',
};

function makeBlock(kind: PaletteKind): Block {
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
      return { type: 'if', cond: 'ahead-gem', body: [] };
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
  /** Gently pulse the first palette block (onboarding / idle nudge). */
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

  const hasFunctions = !!level.functions?.length;
  const list = tab === 'main' ? program : (functions[tab] ?? []);
  const effFocus = getContainer(list, focus) ? focus : [];

  function updateList(next: Block[]) {
    if (tab === 'main') onChange(next, functions);
    else onChange(program, { ...functions, [tab]: next });
  }

  function add(kind: PaletteKind) {
    onInteract();
    updateList(addToContainer(list, effFocus, makeBlock(kind)));
  }

  function remove(path: number[]) {
    onInteract();
    const next = removeBlockAt(list, path);
    updateList(next);
    if (!getContainer(next, focus)) setFocus([]);
  }

  function times(path: number[], delta: number) {
    onInteract();
    const block = getContainer(list, path.slice(0, -1))?.[path[path.length - 1]];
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
    return b.type === 'call' ? `kind-call${b.fn}` : `kind-${b.type}`;
  }

  function renderList(items: Block[], prefix: number[], depth: number): ReactNode {
    if (items.length === 0) {
      return <div className="empty-slot">kosong — ketuk blok di bawah 👇</div>;
    }
    return items.map((b, i) => {
      const path = [...prefix, i];
      const key = path.join('.');
      const container = isContainer(b);
      const focused = container && key === focusKey;
      return (
        <div
          className={`node ${kindClass(b)}${key === activeKey ? ' active-node' : ''}${focused ? ' focused-node' : ''}${key === failKey ? ' fail-node' : ''}`}
          key={key}
          style={{ marginLeft: depth * 12 }}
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
              <button className="focus-btn" onClick={() => setFocus(path)} aria-label="Isi blok ini">
                ＋ isi
              </button>
            )}
            <button className="del-btn" onClick={() => remove(path)} aria-label="Hapus blok">
              ✕
            </button>
          </div>
          {container && <div className="children">{renderList(b.body, path, depth + 1)}</div>}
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
        <span>{tab === 'main' ? 'Utama' : `Paket ${tab}`}</span>
        {effFocus.length > 0 && (
          <button className="link-btn" onClick={() => setFocus(effFocus.slice(0, -1))}>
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
          </button>
        ))}
      </div>
    </div>
  );
}