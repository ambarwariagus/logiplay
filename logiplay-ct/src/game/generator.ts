// Procedural challenge generators with rich variety across all 8 pure mechanics.
// Deterministic per (difficulty, seed), guaranteed valid & solvable by construction/verifier.
import type { Block, Condition, FunctionTable, Level, Phase, Pos } from './engine.ts';
import { runProgram } from './engine.ts';
import { totalProgramBlocks } from './program.ts';
import type { PlayerSkillProfile } from './adaptive.ts';
import { pickNextAdaptiveSkill, pickTargetDifficulty, ratingToRank } from './adaptive.ts';
import type {
  BalanceChallenge,
  BalanceChoice,
  BalanceToken,
  Challenge,
  ChartChallenge,
  CurriculumPhase,
  DeduceAttr,
  DeduceCandidate,
  DeduceRule,
  FractionChallenge,
  GridChallenge,
  LogicChallenge,
  LogicDeduceChallenge,
  LogicSortChallenge,
  MeasureChallenge,
  PatternChallenge,
  PatternTile,
  SkillTag,
  SortItem,
} from './types.ts';

// ---------- PRNG helpers ----------
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rng = () => number;
const int = (r: Rng, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
const pick = <T,>(r: Rng, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];
function shuffle<T>(r: Rng, xs: readonly T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function phaseOf(difficulty: number): CurriculumPhase {
  return ratingToRank(difficulty).phase;
}

const OLD_PHASE: Record<CurriculumPhase, Phase> = { F: 'TK', A: 'SD1', B: 'SD1', C: 'SD2' };

function distractors(r: Rng, target: number, count: number, min = 1): number[] {
  const offsets = shuffle(r, [-4, -3, -2, -1, 1, 2, 3, 4, 5, -5]);
  const out: number[] = [];
  for (const o of offsets) {
    const v = target + o;
    if (v >= min && v !== target && !out.includes(v)) out.push(v);
    if (out.length === count) return out;
  }
  let v = target + 6;
  while (out.length < count) out.push(v++);
  return out;
}

function numberChoices(r: Rng, target: number, total: number, emoji?: string): BalanceChoice[] {
  const vals = shuffle(r, [target, ...distractors(r, target, total - 1)]);
  return vals.map((v) => ({ id: `c${v}`, label: String(v), emoji, value: v }));
}

// ---------- 1. Balance (Timbangan Awan — 10+ variations across F/A/B/C) ----------
export function generateBalanceChallenge(difficulty: number, seed: number): BalanceChallenge {
  const r = mulberry32(seed);
  const phase = phaseOf(difficulty);
  const base = {
    id: `gen-balance-${seed}-${Math.round(difficulty)}`,
    worldId: 'matematika',
    skill: 'math-balance' as SkillTag,
    pillarTags: ['M', 'PS'] as ('M' | 'PS')[],
    difficulty,
    curriculumPhase: phase,
    kind: 'balance' as const,
  };

  if (phase === 'F') {
    const emoji = pick(r, ['🍎', '⭐', '🍌', '🐟', '🦋', '🍩']);
    const right = int(r, 1, 3);
    const left = int(r, right + 1, 7);
    const target = left - right;
    return {
      ...base,
      title: 'Timbangan Benda',
      objective: 'Menyamakan jumlah benda konkret di kedua sisi timbangan',
      mode: 'add-weights',
      leftTokens: [{ kind: 'objects', emoji, count: left }],
      rightTokens: [{ kind: 'objects', emoji, count: right }],
      choices: numberChoices(r, target, 4, emoji),
      maxSlots: 1,
      targetAnswer: target,
      intro: `Timbangan miring! Tambahkan ${emoji} di kanan sampai seimbang.`,
      hint: `Kiri ada ${left} ${emoji}, kanan ada ${right}. Kurang berapa di kanan?`,
    };
  }

  if (phase === 'A') {
    const variant = pick(r, ['two-add', 'three-add', 'single'] as const);
    if (variant === 'three-add') {
      const a = int(r, 2, 5);
      const b = int(r, 2, 5);
      const c = int(r, 2, 5);
      const left = a + b + c;
      const right = int(r, 3, left - 2);
      const target = left - right;
      return {
        ...base,
        title: 'Tiga Bilangan Seimbang',
        objective: 'Menyelesaikan kesetaraan penjumlahan tiga bilangan',
        mode: 'add-weights',
        leftTokens: [
          { kind: 'number', value: a },
          { kind: 'number', value: b },
          { kind: 'number', value: c },
        ],
        rightTokens: [{ kind: 'number', value: right }],
        choices: numberChoices(r, target, 4),
        maxSlots: 1,
        targetAnswer: target,
        intro: 'Jumlahkan ketiga angka di kiri, lalu seimbangkan sisi kanan!',
        hint: `${a} + ${b} + ${c} = ${left}. Lalu ${left} − ${right} = berapa?`,
      };
    }
    if (variant === 'single') {
      const left = int(r, 9, 18);
      const right = int(r, 3, left - 2);
      const target = left - right;
      return {
        ...base,
        title: 'Lengkapi Pasangan',
        objective: 'Menentukan pelengkap bilangan hingga 18 pada timbangan',
        mode: 'add-weights',
        leftTokens: [{ kind: 'number', value: left }],
        rightTokens: [{ kind: 'number', value: right }],
        choices: numberChoices(r, target, 4),
        maxSlots: 1,
        targetAnswer: target,
        intro: `Kiri beratnya ${left}. Kanan sudah ${right}. Tambah berapa lagi?`,
        hint: `${right} ditambah berapa supaya jadi ${left}?`,
      };
    }
    const a = int(r, 3, 9);
    const b = int(r, 3, 9);
    const left = a + b;
    const right = int(r, 2, Math.min(left - 2, 11));
    const target = left - right;
    return {
      ...base,
      title: 'Timbangan Angka',
      objective: 'Memahami tanda sama dengan (=) pada penjumlahan dua sisi',
      mode: 'add-weights',
      leftTokens: [
        { kind: 'number', value: a },
        { kind: 'number', value: b },
      ],
      rightTokens: [{ kind: 'number', value: right }],
      choices: numberChoices(r, target, 4),
      maxSlots: 1,
      targetAnswer: target,
      intro: 'Samakan berat kiri dan kanan. Pilih angka yang pas!',
      hint: `Jumlahkan kiri dulu: ${a} + ${b} = ${left}. Lalu ${left} − ${right} = berapa?`,
    };
  }

  if (phase === 'B') {
    const icon = pick(r, ['📦', '🧺', '🎁']);
    const times = int(r, 2, 5);
    const each = int(r, 2, 6);
    const extra = r() < 0.4 ? int(r, 1, 5) : 0;
    const left = times * each + extra;
    const right = int(r, 2, left - 2);
    const target = left - right;
    const leftTokens: BalanceToken[] =
      extra > 0
        ? [
            { kind: 'group', times, each, emoji: icon },
            { kind: 'number', value: extra },
          ]
        : [{ kind: 'group', times, each, emoji: icon }];
    return {
      ...base,
      title: extra > 0 ? 'Kelompok & Tambahan' : 'Timbangan Kelompok',
      objective: 'Menghubungkan perkalian kelompok dengan kesetaraan timbangan',
      mode: 'add-weights',
      leftTokens,
      rightTokens: [{ kind: 'number', value: right }],
      choices: numberChoices(r, target, 4),
      maxSlots: 1,
      targetAnswer: target,
      intro:
        extra > 0
          ? `${times} kelompok isi ${each} ditambah ${extra}. Seimbangkan kanan!`
          : `${times} kelompok, isi tiap kelompok ${each}. Seimbangkan timbangannya!`,
      hint:
        extra > 0
          ? `${times} × ${each} + ${extra} = ${left}. Lalu ${left} − ${right} = berapa?`
          : `${times} × ${each} = ${left}. Lalu ${left} − ${right} = berapa?`,
    };
  }

  const coeff = pick(r, [1, 2, 3]);
  const hidden = int(r, 2, 9);
  const k = coeff === 3 ? 0 : int(r, 1, 9);
  const total = coeff * hidden + k;
  const mystery: BalanceToken = { kind: 'mystery', coeff, hiddenValue: hidden };
  const leftTokens: BalanceToken[] = k > 0 ? [mystery, { kind: 'number', value: k }] : [mystery];
  return {
    ...base,
    title: 'Kotak Misteri',
    objective: 'Menentukan nilai variabel tak diketahui (pra-aljabar)',
    mode: 'solve-mystery',
    leftTokens,
    rightTokens: [{ kind: 'number', value: total }],
    choices: numberChoices(r, hidden, 4, '📦'),
    maxSlots: 1,
    targetAnswer: hidden,
    intro: 'Berapa isi kotak 📦? Cari angka yang membuat timbangan seimbang.',
    hint:
      coeff === 1
        ? `📦 + ${k} = ${total}. Berapa isi 📦?`
        : k === 0
          ? `${coeff} kotak = ${total}. Bagi ${total} dengan ${coeff}!`
          : `${coeff} kotak + ${k} = ${total}. Jadi ${coeff} kotak = ${total - k}. Satu kotak?`,
  };
}

// ---------- 2. Pattern (Jembatan Pola — 12+ variations & themes) ----------
const SHAPES: { shape: NonNullable<PatternTile['shape']>; label: string }[] = [
  { shape: 'circle', label: 'bulat' },
  { shape: 'square', label: 'kotak' },
  { shape: 'triangle', label: 'segitiga' },
  { shape: 'star', label: 'bintang' },
];
const COLORS = ['#ff6b6b', '#4dabf7', '#51cf66', '#fcc419'];

const EMOJI_THEMES: { emoji: string; label: string; bg: string }[][] = [
  [
    { emoji: '🍎', label: 'apel', bg: '#fee2e2' },
    { emoji: '🍌', label: 'pisang', bg: '#fef9c3' },
    { emoji: '🍇', label: 'anggur', bg: '#f3e8ff' },
    { emoji: '🍓', label: 'stroberi', bg: '#ffe4e6' },
  ],
  [
    { emoji: '🐶', label: 'anjing', bg: '#ffedd5' },
    { emoji: '🐱', label: 'kucing', bg: '#fef3c7' },
    { emoji: '🐰', label: 'kelinci', bg: '#fce7f3' },
    { emoji: '🐸', label: 'katak', bg: '#dcfce7' },
  ],
  [
    { emoji: '☀️', label: 'matahari', bg: '#fef08a' },
    { emoji: '🌙', label: 'bulan', bg: '#e0e7ff' },
    { emoji: '⭐', label: 'bintang', bg: '#fef3c7' },
    { emoji: '☁️', label: 'awan', bg: '#e0f2fe' },
  ],
];

export function shapeTile(shapeIdx: number, colorIdx: number): PatternTile {
  const s = SHAPES[shapeIdx];
  return { id: `${s.shape}-${colorIdx}`, label: s.label, bg: COLORS[colorIdx], shape: s.shape };
}

export function numTile(v: number): PatternTile {
  return { id: `n${v}`, label: String(v), bg: '#e7f5ff' };
}

function finishPattern(
  r: Rng,
  base: Omit<PatternChallenge, 'sequence' | 'choices' | 'answers' | 'intro' | 'hint' | 'title'>,
  full: PatternTile[],
  gaps: number[],
  extra: PatternTile[],
  title: string,
  intro: string,
  hint: string,
): PatternChallenge {
  const answers = gaps.map((g) => full[g].id);
  const sequence = full.map((t, i) => (gaps.includes(i) ? null : t));
  const pool: PatternTile[] = [];
  for (const t of [...gaps.map((g) => full[g]), ...extra]) {
    if (!pool.some((p) => p.id === t.id)) pool.push(t);
  }
  const want = gaps.length === 1 ? 4 : 5;
  return {
    ...base,
    title,
    sequence,
    choices: shuffle(r, pool.slice(0, Math.max(want, gaps.length))),
    answers,
    intro,
    hint,
  };
}

export function generatePatternChallenge(difficulty: number, seed: number): PatternChallenge {
  const r = mulberry32(seed);
  const phase = phaseOf(difficulty);
  const base = {
    id: `gen-pattern-${seed}-${Math.round(difficulty)}`,
    worldId: 'pola',
    skill: 'pattern' as SkillTag,
    pillarTags: ['M', 'CT'] as ('M' | 'CT')[],
    difficulty,
    curriculumPhase: phase,
    kind: 'pattern' as const,
  };

  if (phase === 'F') {
    const kind = pick(r, ['AB', 'ABC', 'AAB', 'ABB'] as const);
    const useEmoji = r() < 0.5;
    let tiles: PatternTile[];
    let spare: PatternTile;
    if (useEmoji) {
      const theme = shuffle(r, pick(r, EMOJI_THEMES));
      tiles = theme.slice(0, 3).map((e, i) => ({
        id: `em-${i}-${e.label}`,
        label: e.emoji,
        emoji: e.emoji,
        bg: e.bg,
      }));
      spare = {
        id: `em-3-${theme[3].label}`,
        label: theme[3].emoji,
        emoji: theme[3].emoji,
        bg: theme[3].bg,
      };
    } else {
      const shapesOrder = shuffle(r, [0, 1, 2, 3]);
      const colorsOrder = shuffle(r, [0, 1, 2, 3]);
      tiles = [0, 1, 2].map((i) => shapeTile(shapesOrder[i], colorsOrder[i]));
      spare = shapeTile(shapesOrder[3], colorsOrder[3]);
    }
    const unit: number[] =
      kind === 'AB' ? [0, 1] : kind === 'ABC' ? [0, 1, 2] : kind === 'AAB' ? [0, 0, 1] : [0, 1, 1];
    const full = Array.from({ length: 6 }, (_, i) => tiles[unit[i % unit.length]]);
    const gap = pick(r, [4, 5]);
    const extra = [...tiles.filter((t) => t.id !== full[gap].id), spare];
    return finishPattern(
      r,
      { ...base, objective: `Melengkapi pola berulang ${kind}` },
      full,
      [gap],
      extra,
      useEmoji ? 'Jembatan Gambar' : 'Jembatan Bentuk',
      'Jembatannya ada yang bolong. Pilih ubin yang pas supaya pola tidak putus!',
      'Lihat urutan ubin yang berulang dari kiri ke kanan.',
    );
  }

  const nums = (a: number[]) => a.map(numTile);

  if (phase === 'A') {
    const down = r() < 0.35;
    const step = down ? pick(r, [2, 3, 5]) : pick(r, [2, 3, 4, 5, 10]);
    const start = down ? int(r, step * 5 + 2, step * 7 + 8) : int(r, 1, 12);
    const seq = Array.from({ length: 5 }, (_, i) => (down ? start - i * step : start + i * step));
    const gap = pick(r, [2, 3, 4]);
    const answer = seq[gap];
    return finishPattern(
      r,
      { ...base, objective: `Menentukan bilangan hilang pada pola loncat ${down ? `−${step}` : `+${step}`}` },
      nums(seq),
      [gap],
      nums(distractors(r, answer, 3)),
      down ? 'Jembatan Mundur' : 'Jembatan Loncat Angka',
      down
        ? 'Angkanya turun dengan jarak yang sama. Isi angka yang hilang!'
        : 'Angkanya naik dengan lompatan yang sama. Isi angka yang hilang!',
      down ? `Setiap ubin turun ${step}.` : `Setiap ubin naik ${step}.`,
    );
  }

  if (phase === 'B') {
    const kind = pick(r, ['down', 'double', 'triple', 'grow'] as const);
    let seq: number[];
    let hint: string;
    let gap = pick(r, [3, 4]);
    if (kind === 'down') {
      const step = int(r, 3, 7);
      const start = int(r, 32, 55);
      seq = Array.from({ length: 5 }, (_, i) => start - i * step);
      hint = `Angkanya turun ${step} setiap ubin.`;
    } else if (kind === 'double') {
      const start = int(r, 1, 4);
      seq = Array.from({ length: 5 }, (_, i) => start * 2 ** i);
      hint = 'Setiap angka dikali 2 untuk jadi angka berikutnya.';
    } else if (kind === 'triple') {
      const start = int(r, 1, 2);
      seq = Array.from({ length: 4 }, (_, i) => start * 3 ** i);
      gap = 3;
      hint = 'Setiap angka dikali 3 untuk jadi angka berikutnya.';
    } else {
      const d = int(r, 1, 3);
      seq = [int(r, 1, 6)];
      for (let i = 0; i < 4; i++) seq.push(seq[i] + d + i);
      hint = `Selisihnya makin besar: +${d}, +${d + 1}, +${d + 2}, ...`;
      gap = 4;
    }
    const answer = seq[gap];
    return finishPattern(
      r,
      { ...base, objective: 'Menemukan aturan pola tumbuh atau perkalian' },
      nums(seq),
      [gap],
      nums(distractors(r, answer, 3)),
      'Jembatan Pola Tumbuh',
      'Temukan aturan pola, lalu isi ubin yang hilang.',
      hint,
    );
  }

  const kind = pick(r, ['x2p1', 'alt', 'fib', 'double2'] as const);
  let seq: number[];
  let hint: string;
  if (kind === 'x2p1') {
    const start = int(r, 1, 3);
    seq = [start];
    for (let i = 0; i < 5; i++) seq.push(seq[i] * 2 + 1);
    hint = 'Setiap angka dikali 2, lalu ditambah 1.';
  } else if (kind === 'alt') {
    const a = int(r, 2, 5);
    const b = int(r, 6, 10);
    seq = [int(r, 1, 6)];
    for (let i = 0; i < 5; i++) seq.push(seq[i] + (i % 2 === 0 ? a : b));
    hint = `Naik bergantian: +${a}, lalu +${b}, lalu +${a}, ...`;
  } else if (kind === 'double2') {
    const start = int(r, 1, 3);
    seq = Array.from({ length: 6 }, (_, i) => start * 2 ** i);
    hint = 'Setiap angka selalu dikali 2.';
  } else {
    const a = int(r, 1, 3);
    const b = int(r, 2, 4);
    seq = [a, b];
    for (let i = 2; i < 6; i++) seq.push(seq[i - 1] + seq[i - 2]);
    hint = 'Angka berikutnya = jumlah dua angka sebelumnya.';
  }
  const gaps = [3, 5];
  const extra = [
    ...nums(distractors(r, seq[3], 2)),
    ...nums(distractors(r, seq[5], 2)),
  ].filter((t) => t.id !== numTile(seq[3]).id && t.id !== numTile(seq[5]).id);
  return finishPattern(
    r,
    { ...base, objective: 'Menemukan aturan pola kompleks untuk mengisi 2 celah' },
    nums(seq),
    gaps,
    extra,
    'Jembatan Rahasia',
    'Dua ubin hilang! Temukan aturan polanya dan isi keduanya.',
    hint,
  );
}

// ---------- 3. Logic Sort (Gerbang Sortir — 100% Sort across F/A/B/C) ----------
const SHAPE_EMOJI = {
  redCircle: { emoji: '🔴', label: 'Bulat merah', circle: true, red: true, blue: false },
  blueCircle: { emoji: '🔵', label: 'Bulat biru', circle: true, red: false, blue: true },
  greenCircle: { emoji: '🟢', label: 'Bulat hijau', circle: true, red: false, blue: false },
  redSquare: { emoji: '🟥', label: 'Kotak merah', circle: false, red: true, blue: false },
  blueSquare: { emoji: '🟦', label: 'Kotak biru', circle: false, red: false, blue: true },
  greenSquare: { emoji: '🟩', label: 'Kotak hijau', circle: false, red: false, blue: false },
} as const;
type ShapeKey = keyof typeof SHAPE_EMOJI;
const SHAPE_KEYS = Object.keys(SHAPE_EMOJI) as ShapeKey[];
const CARD_BG = '#fff8e1';

function pickBalancedKeys(r: Rng, n: number, isLeft: (k: ShapeKey) => boolean): ShapeKey[] {
  const lefts = SHAPE_KEYS.filter(isLeft);
  const rights = SHAPE_KEYS.filter((k) => !isLeft(k));
  const out: ShapeKey[] = [pick(r, lefts), pick(r, rights)];
  while (out.length < n) out.push(pick(r, SHAPE_KEYS));
  return shuffle(r, out);
}

export function generateLogicSortChallenge(difficulty: number, seed: number): LogicSortChallenge {
  const r = mulberry32(seed);
  const phase = phaseOf(difficulty);
  const base = {
    id: `gen-sort-${seed}-${Math.round(difficulty)}`,
    worldId: 'logika',
    skill: 'logic' as SkillTag,
    pillarTags: ['L', 'CT'] as ('L' | 'CT')[],
    difficulty,
    curriculumPhase: phase,
    kind: 'logic' as const,
    subMode: 'sort' as const,
  };
  const mkItems = (keys: ShapeKey[], isLeft: (k: ShapeKey) => boolean): SortItem[] =>
    keys.map((k, i) => ({
      id: `i${i}-${k}`,
      emoji: SHAPE_EMOJI[k].emoji,
      label: SHAPE_EMOJI[k].label,
      colorBg: CARD_BG,
      targetBin: isLeft(k) ? 'left' : 'right',
    }));

  if (phase === 'F') {
    const mode = pick(r, ['shape', 'fruit-animal', 'star-heart'] as const);
    if (mode === 'fruit-animal') {
      const fruits = [
        { emoji: '🍎', label: 'Apel', bin: 'left' as const },
        { emoji: '🍌', label: 'Pisang', bin: 'left' as const },
        { emoji: '🍇', label: 'Anggur', bin: 'left' as const },
      ];
      const animals = [
        { emoji: '🐶', label: 'Anjing', bin: 'right' as const },
        { emoji: '🐱', label: 'Kucing', bin: 'right' as const },
        { emoji: '🐸', label: 'Katak', bin: 'right' as const },
      ];
      const chosen = shuffle(r, [
        ...shuffle(r, fruits).slice(0, 2),
        ...shuffle(r, animals).slice(0, 2),
      ]);
      return {
        ...base,
        title: 'Sortir Buah & Hewan',
        objective: 'Mengelompokkan benda ke dua kategori dasar (buah vs hewan)',
        ruleBadge: '🍎',
        ruleText: 'Buah ke kiri, hewan ke kanan!',
        leftBinLabel: 'Buah',
        leftBinIcon: '🍎',
        rightBinLabel: 'Hewan',
        rightBinIcon: '🐶',
        items: chosen.map((it, i) => ({
          id: `fa${i}`,
          emoji: it.emoji,
          label: it.label,
          colorBg: CARD_BG,
          targetBin: it.bin,
        })),
        intro: 'Pisahkan mana yang buah dan mana yang hewan!',
        hint: 'Buah masuk ke keranjang kiri, hewan ke keranjang kanan.',
      };
    }
    if (mode === 'star-heart') {
      const items = shuffle(r, [
        { emoji: '⭐', label: 'Bintang kuning', bin: 'left' as const },
        { emoji: '🌟', label: 'Bintang bersinar', bin: 'left' as const },
        { emoji: '❤️', label: 'Hati merah', bin: 'right' as const },
        { emoji: '💙', label: 'Hati biru', bin: 'right' as const },
      ]);
      return {
        ...base,
        title: 'Sortir Bintang & Hati',
        objective: 'Mengelompokkan benda berdasarkan bentuk sambil mengabaikan warna',
        ruleBadge: '⭐',
        ruleText: 'Bintang ke kiri, hati ke kanan. Warna tidak penting!',
        leftBinLabel: 'Bintang',
        leftBinIcon: '⭐',
        rightBinLabel: 'Hati',
        rightBinIcon: '❤️',
        items: items.map((it, i) => ({
          id: `sh${i}`,
          emoji: it.emoji,
          label: it.label,
          colorBg: CARD_BG,
          targetBin: it.bin,
        })),
        intro: 'Bintang ke kiri, hati ke kanan!',
        hint: 'Lihat bentuknya saja: bintang atau hati?',
      };
    }
    const isLeft = (k: ShapeKey) => SHAPE_EMOJI[k].circle;
    return {
      ...base,
      title: 'Sortir Bentuk',
      objective: 'Mengelompokkan bentuk bulat dan kotak tanpa terkecoh warna',
      ruleBadge: '⚪',
      ruleText: 'Bulat ke kiri, kotak ke kanan. Warna tidak penting!',
      leftBinLabel: 'Bulat',
      leftBinIcon: '⚪',
      rightBinLabel: 'Kotak',
      rightBinIcon: '⬜',
      items: mkItems(pickBalancedKeys(r, 4, isLeft), isLeft),
      intro: 'Pisahkan benda berdasarkan bentuknya. Abaikan warnanya ya!',
      hint: 'Lihat bentuknya saja: bulat atau kotak?',
    };
  }

  if (phase === 'A') {
    const mode = pick(r, ['gt', 'lt', 'parity'] as const);
    const nums = shuffle(r, Array.from({ length: 14 }, (_, i) => i + 1));
    let isLeftNum: (n: number) => boolean;
    let rule: { title: string; text: string; l: string; rr: string; li: string; ri: string; hint: string };
    if (mode === 'gt') {
      const t = int(r, 4, 8);
      isLeftNum = (n) => n > t;
      rule = {
        title: `Lebih dari ${t}`,
        text: `Angka lebih dari ${t} ke kiri. Selain itu ke kanan.`,
        l: `Lebih dari ${t}`,
        rr: `${t} atau kurang`,
        li: '⬆️',
        ri: '⬇️',
        hint: `Bandingkan dengan ${t}. Apakah lebih besar dari ${t}?`,
      };
    } else if (mode === 'lt') {
      const t = int(r, 5, 9);
      isLeftNum = (n) => n < t;
      rule = {
        title: `Kurang dari ${t}`,
        text: `Angka kurang dari ${t} ke kiri. Selain itu ke kanan.`,
        l: `Kurang dari ${t}`,
        rr: `${t} atau lebih`,
        li: '⬇️',
        ri: '⬆️',
        hint: `Bandingkan dengan ${t}. Apakah lebih kecil dari ${t}?`,
      };
    } else {
      isLeftNum = (n) => n % 2 === 0;
      rule = {
        title: 'Genap & Ganjil',
        text: 'Angka GENAP ke kiri, angka GANJIL ke kanan.',
        l: 'Genap',
        rr: 'Ganjil',
        li: '2️⃣',
        ri: '1️⃣',
        hint: 'Genap bisa dibagi dua sama rata: 2, 4, 6, 8, ...',
      };
    }
    const lefts = nums.filter(isLeftNum);
    const rights = nums.filter((n) => !isLeftNum(n));
    const chosen = shuffle(r, [lefts[0], rights[0], lefts[1], rights[1], lefts[2]]);
    return {
      ...base,
      title: rule.title,
      objective: `Menyortir bilangan berdasarkan aturan (${rule.title})`,
      ruleBadge: '🔢',
      ruleText: rule.text,
      leftBinLabel: rule.l,
      leftBinIcon: rule.li,
      rightBinLabel: rule.rr,
      rightBinIcon: rule.ri,
      items: chosen.map((n, i) => ({
        id: `n${i}-${n}`,
        emoji: String(n),
        label: String(n),
        colorBg: CARD_BG,
        numberVal: n,
        targetBin: isLeftNum(n) ? 'left' : 'right',
      })),
      intro: 'Baca aturannya, lalu masukkan setiap angka ke keranjang yang benar.',
      hint: rule.hint,
    };
  }

  if (phase === 'B') {
    const mode = pick(r, ['and-red-circle', 'and-blue-square', 'or-red-circle'] as const);
    if (mode === 'and-blue-square') {
      const isLeft = (k: ShapeKey) => !SHAPE_EMOJI[k].circle && SHAPE_EMOJI[k].blue;
      return {
        ...base,
        title: 'Gerbang DAN (Biru)',
        objective: 'Menerapkan operator logika DAN pada 2 syarat (Kotak DAN Biru)',
        ruleBadge: '🟦',
        ruleText: 'Hanya KOTAK dan BIRU ke kiri. Sisanya ke kanan.',
        leftBinLabel: 'Kotak DAN biru',
        leftBinIcon: '✅',
        rightBinLabel: 'Bukan itu',
        rightBinIcon: '❌',
        items: mkItems(pickBalancedKeys(r, 5, isLeft), isLeft),
        intro: 'Dua syarat sekaligus! Harus kotak DAN biru.',
        hint: 'Cek dua hal: kotak? biru? Keduanya harus ya.',
      };
    }
    if (mode === 'or-red-circle') {
      const isLeft = (k: ShapeKey) => SHAPE_EMOJI[k].circle || SHAPE_EMOJI[k].red;
      return {
        ...base,
        title: 'Gerbang ATAU',
        objective: 'Menerapkan operator logika ATAU (salah satu syarat cukup)',
        ruleBadge: '🔴',
        ruleText: 'Yang BULAT atau MERAH ke kiri. Sisanya ke kanan.',
        leftBinLabel: 'Bulat ATAU merah',
        leftBinIcon: '✅',
        rightBinLabel: 'Bukan keduanya',
        rightBinIcon: '❌',
        items: mkItems(pickBalancedKeys(r, 5, isLeft), isLeft),
        intro: 'Cukup salah satu syarat! Bulat ATAU merah masuk ke kiri.',
        hint: 'Jika bulat → kiri. Jika merah → kiri. Hanya kotak biru/hijau yang ke kanan.',
      };
    }
    const isLeft = (k: ShapeKey) => SHAPE_EMOJI[k].circle && SHAPE_EMOJI[k].red;
    return {
      ...base,
      title: 'Gerbang DAN',
      objective: 'Menerapkan operator logika DAN pada 2 syarat (Bulat DAN Merah)',
      ruleBadge: '🔴',
      ruleText: 'Hanya yang BULAT dan MERAH boleh ke kiri. Sisanya ke kanan.',
      leftBinLabel: 'Bulat DAN merah',
      leftBinIcon: '✅',
      rightBinLabel: 'Bukan itu',
      rightBinIcon: '❌',
      items: mkItems(pickBalancedKeys(r, 5, isLeft), isLeft),
      intro: 'Dua syarat sekaligus! Benda harus bulat dan merah.',
      hint: 'Cek dua hal: apakah bulat? apakah merah? Keduanya harus ya.',
    };
  }

  // Phase C: BUKAN or compound numeric DAN
  if (r() < 0.5) {
    const isLeft = (k: ShapeKey) => !SHAPE_EMOJI[k].red;
    return {
      ...base,
      title: 'Gerbang BUKAN Merah',
      objective: 'Menerapkan logika negasi (BUKAN) pada atribut warna',
      ruleBadge: '🚫',
      ruleText: 'Yang BUKAN merah ke kiri. Yang merah ke kanan.',
      leftBinLabel: 'Bukan merah',
      leftBinIcon: '✅',
      rightBinLabel: 'Merah',
      rightBinIcon: '🔴',
      items: mkItems(pickBalancedKeys(r, 5, isLeft), isLeft),
      intro: 'Hati-hati dengan kata BUKAN! Pisahkan semua yang bukan warna merah.',
      hint: 'Kalau warnanya biru atau hijau (bukan merah), masuk ke kiri.',
    };
  }
  const nums = shuffle(r, Array.from({ length: 16 }, (_, i) => i + 1));
  const isLeftNum = (n: number) => n % 2 === 0 && n > 6;
  const lefts = nums.filter(isLeftNum);
  const rights = nums.filter((n) => !isLeftNum(n));
  const chosen = shuffle(r, [lefts[0], lefts[1], rights[0], rights[1], rights[2]]);
  return {
    ...base,
    title: 'Genap DAN > 6',
    objective: 'Menggabungkan 2 syarat bilangan (Genap DAN Lebih dari 6)',
    ruleBadge: '🎯',
    ruleText: 'Angka GENAP dan LEBIH DARI 6 ke kiri. Sisanya ke kanan.',
    leftBinLabel: 'Genap DAN > 6',
    leftBinIcon: '✅',
    rightBinLabel: 'Lainnya',
    rightBinIcon: '❌',
    items: chosen.map((n, i) => ({
      id: `cn${i}-${n}`,
      emoji: String(n),
      label: String(n),
      colorBg: CARD_BG,
      numberVal: n,
      targetBin: isLeftNum(n) ? 'left' : 'right',
    })),
    intro: 'Dua syarat angka sekaligus: harus GENAP dan LEBIH DARI 6!',
    hint: 'Contoh yang cocok: 8, 10, 12, 14, 16.',
  };
}

// ---------- 4. Logic Deduce (Menara Detektif — 100% Deduce across A/B/C) ----------
export function generateLogicDeduceChallenge(difficulty: number, seed: number): LogicDeduceChallenge {
  const r = mulberry32(seed);
  const phase = phaseOf(difficulty);
  const ANIMALS = shuffle(r, [
    { emoji: '🐱', label: 'Kucing' },
    { emoji: '🐶', label: 'Anjing' },
    { emoji: '🐰', label: 'Kelinci' },
    { emoji: '🐼', label: 'Panda' },
    { emoji: '🦊', label: 'Rubah' },
    { emoji: '🐸', label: 'Katak' },
  ]).slice(0, 4);
  const HATS = [
    { v: '🎩', t: 'topi tinggi' },
    { v: '👒', t: 'topi jerami' },
    { v: '🧢', t: 'topi kasket' },
    { v: '👑', t: 'mahkota' },
  ];
  const ITEMS = [
    { v: '🎈', t: 'balon' },
    { v: '🍎', t: 'apel' },
    { v: '⚽', t: 'bola' },
    { v: '📚', t: 'buku' },
  ];
  const attrOf = (c: DeduceCandidate, a: DeduceAttr) => c.attrs[a];
  const nameOf = (a: DeduceAttr, v: string) =>
    a === 'hat'
      ? HATS.find((h) => h.v === v)!.t
      : a === 'item'
        ? ITEMS.find((i) => i.v === v)!.t
        : ANIMALS.find((x) => x.emoji === v)!.label;

  const negRate = phase === 'F' || phase === 'A' ? 0.15 : phase === 'B' ? 0.55 : 0.85;
  const clueCount = phase === 'F' || phase === 'A' ? 2 : 3;

  let result: { cands: DeduceCandidate[]; answer: DeduceCandidate; rules: DeduceRule[] } | null = null;
  for (let attempt = 0; attempt < 300 && !result; attempt++) {
    const cands: DeduceCandidate[] = ANIMALS.map((an, i) => {
      const hat = pick(r, HATS).v;
      const item = pick(r, ITEMS).v;
      return {
        id: `d${i}`,
        emoji: an.emoji,
        label: an.label,
        badge: `${hat} ${item}`,
        attrs: { hat, item, animal: an.emoji },
      };
    });
    const answer = pick(r, cands);
    const attrs: DeduceAttr[] =
      clueCount === 2 ? ['hat', 'item'] : shuffle(r, ['hat', 'item', 'animal'] as DeduceAttr[]);
    const rules: DeduceRule[] = [];
    for (const a of attrs) {
      const wantNeg = a === 'animal' ? true : r() < negRate;
      if (!wantNeg) rules.push({ attr: a, value: attrOf(answer, a), negate: false });
      else {
        const others = cands.map((c) => attrOf(c, a)).filter((v) => v !== attrOf(answer, a));
        if (others.length === 0) rules.push({ attr: a, value: attrOf(answer, a), negate: false });
        else rules.push({ attr: a, value: pick(r, others), negate: true });
      }
    }
    const matching = cands.filter((c) =>
      rules.every((ru) => (attrOf(c, ru.attr) === ru.value) !== ru.negate),
    );
    if (matching.length === 1 && matching[0].id === answer.id) result = { cands, answer, rules };
  }

  if (!result) {
    const pairs = shuffle(
      r,
      HATS.flatMap((h) => ITEMS.map((i) => [h.v, i.v] as const)),
    ).slice(0, 4);
    const cands: DeduceCandidate[] = ANIMALS.map((an, i) => ({
      id: `d${i}`,
      emoji: an.emoji,
      label: an.label,
      badge: `${pairs[i][0]} ${pairs[i][1]}`,
      attrs: { hat: pairs[i][0], item: pairs[i][1], animal: an.emoji },
    }));
    const answer = pick(r, cands);
    const other = cands.find((c) => c.id !== answer.id)!;
    const rules: DeduceRule[] = [
      { attr: 'hat', value: answer.attrs.hat, negate: false },
      { attr: 'item', value: answer.attrs.item, negate: false },
      ...(clueCount === 3 ? [{ attr: 'animal' as const, value: other.attrs.animal, negate: true }] : []),
    ];
    result = { cands, answer, rules };
  }

  const { cands, answer, rules } = result;
  const clues = rules.map((ru) => {
    const name = nameOf(ru.attr, ru.value);
    if (ru.attr === 'animal') return { icon: `🚫${ru.value}`, text: `Dia bukan ${name}.` };
    const verb = ru.attr === 'hat' ? 'memakai' : 'membawa';
    return ru.negate
      ? { icon: `🚫${ru.value}`, text: `Dia tidak ${verb} ${name}.` }
      : { icon: ru.value, text: `Dia ${verb} ${name}.` };
  });
  return {
    id: `gen-deduce-${seed}-${Math.round(difficulty)}`,
    worldId: 'detektif',
    skill: 'logic',
    pillarTags: ['L', 'PS'],
    objective: 'Menemukan satu-satunya jawaban dengan menggabungkan petunjuk deduktif',
    difficulty,
    curriculumPhase: phase,
    kind: 'logic',
    subMode: 'deduce',
    title: 'Siapa Dia?',
    question: 'Siapa yang sedang dicari detektif?',
    clues,
    rules,
    candidates: cands,
    answerId: answer.id,
    intro: 'Detektif butuh bantuanmu! Baca petunjuk, lalu tebak siapa dia.',
    hint: 'Coret kartu yang tidak cocok dengan petunjuk, satu per satu.',
  };
}

export function generateLogicChallenge(difficulty: number, seed: number): LogicChallenge {
  const phase = phaseOf(difficulty);
  return phase === 'C'
    ? generateLogicDeduceChallenge(difficulty, seed)
    : generateLogicSortChallenge(difficulty, seed);
}

// ---------- 5. Grid Robot (Sequencing, Loops, Debug, Functions, Conditionals) ----------
const fwd = (): Block => ({ type: 'forward' });
const turnBlock = (t: 'left' | 'right'): Block => ({ type: t });
const rep = (times: number, body: Block[]): Block => ({ type: 'repeat', times, body });
const STEP_VEC: readonly (readonly [number, number])[] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

function legsProgram(legs: number[], turns: ('left' | 'right')[], useRepeat: boolean): Block[] {
  const out: Block[] = [];
  legs.forEach((leg, i) => {
    if (useRepeat && leg >= 3) out.push(rep(leg, [fwd()]));
    else for (let k = 0; k < leg; k++) out.push(fwd());
    if (i < turns.length) out.push(turnBlock(turns[i]));
  });
  return out;
}

const SIZE = 5;

function tryBuildGrid(r: Rng, difficulty: number, seed: number): GridChallenge | null {
  const phase = phaseOf(difficulty);
  const dir = int(r, 0, 3) as 0 | 1 | 2 | 3;
  const start = { x: int(r, 0, SIZE - 1), y: int(r, 0, SIZE - 1), dir };

  let program: Block[];
  let palette: Level['palette'];
  let gemCount = 0;
  let wallCount = 0;
  let title: string;
  let intro: string;
  let hint: string;
  const tr: 'left' | 'right' = pick(r, ['left', 'right'] as const);

  if (phase === 'F') {
    if (r() < 0.6) {
      program = legsProgram([int(r, 2, 4)], [], false);
      palette = ['forward'];
      title = 'Jalan Lurus';
      intro = 'Bantu robot mengambil apel. Hitung langkahnya!';
      hint = 'Hitung petak sampai apel. Tambahkan blok maju sebanyak itu.';
    } else {
      program = legsProgram([int(r, 1, 2), int(r, 1, 2)], [tr], false);
      palette = ['forward', tr];
      title = tr === 'right' ? 'Belok Kanan' : 'Belok Kiri';
      intro = `Jalan lurus lalu belok ${tr === 'right' ? 'kanan' : 'kiri'} ke apel!`;
      hint = `Maju dulu, lalu pakai blok belok ${tr === 'right' ? 'kanan' : 'kiri'}.`;
    }
  } else if (phase === 'A') {
    if (r() < 0.5) {
      program = legsProgram([int(r, 1, 3), int(r, 1, 3)], [tr], false);
      palette = ['forward', 'left', 'right'];
      gemCount = 1;
      wallCount = int(r, 1, 2);
      title = 'Belok & Permata';
      intro = 'Ambil permata dulu, lalu belok menuju apel.';
      hint = 'Maju dulu, belok di sudut, lalu maju lagi. Permata ada di jalur.';
    } else {
      program = [rep(int(r, 3, 4), [fwd()])];
      palette = ['forward', 'repeat'];
      wallCount = int(r, 1, 2);
      title = 'Jalan Berulang';
      intro = 'Jalannya lurus panjang! Pakai blok Ulangi supaya ringkas.';
      hint = 'Masukkan 1 blok Maju ke dalam Ulangi dan atur angkanya.';
    }
  } else if (phase === 'B') {
    if (r() < 0.5) {
      const k = int(r, 2, 3);
      program = [rep(k, [fwd(), turnBlock('right'), fwd(), turnBlock('left')])];
      title = 'Jalan Tangga';
      intro = 'Jalannya seperti tangga. Satu blok Ulangi cukup!';
      hint = 'Ulangi: maju, belok kanan, maju, belok kiri.';
    } else {
      const a = int(r, 2, 4);
      program = legsProgram([a, a], [tr], true);
      title = 'Dua Jalur Ulangi';
      intro = 'Dua jalur sama panjang. Pakai Ulangi supaya ringkas!';
      hint = 'Ulangi maju, belok, lalu ulangi maju lagi.';
    }
    palette = ['forward', 'left', 'right', 'repeat'];
    wallCount = int(r, 1, 3);
    gemCount = r() < 0.5 ? 1 : 0;
  } else {
    const t2: 'left' | 'right' = tr === 'left' ? 'right' : 'left';
    program = legsProgram([int(r, 1, 3), int(r, 2, 3), int(r, 1, 3)], [tr, t2], true);
    palette = ['forward', 'left', 'right', 'repeat'];
    gemCount = 2;
    wallCount = int(r, 2, 3);
    title = 'Jalan Berliku';
    intro = 'Jalannya berliku! Kumpulkan dua permata lalu ke apel.';
    hint = 'Pecah jalan jadi bagian lurus. Pakai Ulangi untuk bagian yang panjang.';
  }

  const probe: Level = {
    id: 'probe',
    topicId: 'adaptif',
    title,
    phase: OLD_PHASE[phase],
    width: SIZE,
    height: SIZE,
    start,
    goal: { x: -1, y: -1 },
    walls: [],
    gems: [],
    palette,
    optimal: 1,
    intro,
    hint,
  };
  const run = runProgram(probe, program, {});
  if (run.collided) return null;
  const cells: Pos[] = [];
  const seen = new Set<string>();
  for (const s of run.steps) {
    const k = `${s.state.x},${s.state.y}`;
    if (!seen.has(k)) {
      seen.add(k);
      cells.push({ x: s.state.x, y: s.state.y });
    }
  }
  const last = run.steps[run.steps.length - 1].state;
  const goal = { x: last.x, y: last.y };
  if (cells.length < 3 || (goal.x === start.x && goal.y === start.y)) return null;

  const candidatesForGems = cells.filter(
    (c) => !(c.x === start.x && c.y === start.y) && !(c.x === goal.x && c.y === goal.y),
  );
  const gems = shuffle(r, candidatesForGems).slice(0, Math.min(gemCount, candidatesForGems.length));
  const free: Pos[] = [];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) if (!seen.has(`${x},${y}`)) free.push({ x, y });
  }
  const walls = shuffle(r, free).slice(0, Math.min(wallCount, free.length));

  const optimal = totalProgramBlocks(program, {});
  const level: Level = { ...probe, id: `gen-grid-${seed}-${Math.round(difficulty)}`, goal, walls, gems, optimal };
  const verify = runProgram(level, program, {});
  if (!verify.success || verify.collided) return null;

  return {
    id: level.id,
    worldId: 'urutan',
    kind: 'grid',
    skill: 'sequencing',
    objective: 'Menyusun algoritma langkah robot menuju tujuan secara efisien',
    pillarTags: ['CT', 'M', 'PS'],
    difficulty,
    curriculumPhase: phase,
    title,
    intro,
    hint,
    level,
  };
}

function fallbackGrid(difficulty: number, seed: number): GridChallenge {
  const phase = phaseOf(difficulty);
  const level: Level = {
    id: `gen-grid-${seed}-${Math.round(difficulty)}`,
    topicId: 'adaptif',
    title: 'Jalan Lurus',
    phase: OLD_PHASE[phase],
    width: SIZE,
    height: SIZE,
    start: { x: 0, y: 2, dir: 1 },
    goal: { x: 3, y: 2 },
    walls: [],
    gems: [],
    palette: ['forward'],
    optimal: 3,
    intro: 'Bantu robot mengambil apel. Hitung langkahnya!',
    hint: 'Tambahkan tiga blok maju.',
  };
  return {
    id: level.id,
    worldId: 'urutan',
    kind: 'grid',
    skill: 'sequencing',
    objective: 'Menyusun langkah gerak lurus berurutan',
    pillarTags: ['CT', 'M'],
    difficulty,
    curriculumPhase: phase,
    title: level.title,
    intro: level.intro,
    hint: level.hint,
    level,
  };
}

export function generateGridChallenge(difficulty: number, seed: number): GridChallenge {
  const r = mulberry32(seed);
  for (let i = 0; i < 80; i++) {
    const built = tryBuildGrid(r, difficulty, seed);
    if (built) return built;
  }
  return fallbackGrid(difficulty, seed);
}

/** Generates a robot debugging puzzle whose prefilled code is guaranteed broken and fixable. */
export function generateDebugChallenge(difficulty: number, seed: number): GridChallenge {
  const r = mulberry32(seed);
  const phase = phaseOf(difficulty);
  const dir = pick(r, [0, 1, 2, 3] as const);
  const [dx, dy] = STEP_VEC[dir];
  const len = phase === 'F' ? int(r, 3, 4) : 4;
  const startX = dx === 1 ? 0 : dx === -1 ? SIZE - 1 : int(r, 1, SIZE - 2);
  const startY = dy === 1 ? 0 : dy === -1 ? SIZE - 1 : int(r, 1, SIZE - 2);
  const goal = { x: startX + dx * len, y: startY + dy * len };

  const useRepeat = phase !== 'F' && r() < 0.6;
  let prefilled: Block[];
  let solution: Block[];
  let palette: Level['palette'];
  let title: string;
  let hint: string;
  if (useRepeat) {
    solution = [rep(len, [fwd()])];
    prefilled = [rep(len - 2, [fwd()])];
    palette = ['forward', 'repeat'];
    title = 'Perbaiki Ulangi';
    hint = `Ubah angka pada blok Ulangi menjadi ${len} kali.`;
  } else if (r() < 0.5) {
    solution = Array.from({ length: len }, () => fwd());
    prefilled = [fwd(), turnBlock('right'), ...Array.from({ length: len - 1 }, () => fwd())];
    palette = ['forward', 'left', 'right'];
    title = 'Hapus Blok Salah';
    hint = 'Ada satu blok belok yang salah arah. Hapus blok itu!';
  } else {
    solution = Array.from({ length: len }, () => fwd());
    prefilled = Array.from({ length: len - 1 }, () => fwd());
    palette = ['forward'];
    title = 'Tambah Blok Kurang';
    hint = 'Robot berhenti sebelum sampai apel. Tambahkan 1 blok Maju lagi!';
  }
  const level: Level = {
    id: `gen-debug-${seed}-${Math.round(difficulty)}`,
    topicId: 'bengkel',
    title,
    phase: OLD_PHASE[phase],
    width: SIZE,
    height: SIZE,
    start: { x: startX, y: startY, dir },
    goal,
    walls: [],
    gems: [],
    palette,
    prefilled,
    optimal: totalProgramBlocks(solution, {}),
    intro: 'Program ini rusak! Jalankan dulu, lihat salahnya, lalu perbaiki.',
    hint,
  };
  return {
    id: level.id,
    worldId: 'urutan',
    kind: 'grid',
    skill: 'debugging',
    objective: 'Menemukan dan memperbaiki kesalahan pada program robot',
    pillarTags: ['CT', 'PS'],
    difficulty,
    curriculumPhase: phase,
    title,
    intro: level.intro,
    hint,
    level,
  };
}

/** Generates a modular function puzzle (Paket A or Paket A & B), verified solvable. */
export function generateFunctionChallenge(difficulty: number, seed: number): GridChallenge {
  const r = mulberry32(seed);
  const phase = phaseOf(difficulty);
  const turn: 'left' | 'right' = pick(r, ['left', 'right'] as const);
  const useTwoFns = phase === 'C';

  const startDir = pick(r, [0, 1, 2, 3] as const);
  const [dx1, dy1] = STEP_VEC[startDir];
  const dir2 = ((startDir + (turn === 'right' ? 1 : 3)) % 4) as 0 | 1 | 2 | 3;
  const [dx2, dy2] = STEP_VEC[dir2];
  const dir3 = ((dir2 + (turn === 'right' ? 1 : 3)) % 4) as 0 | 1 | 2 | 3;
  const [dx3, dy3] = STEP_VEC[dir3];

  const leg = 2;
  // Find a valid starting position inside the 5x5 grid
  for (let attempt = 0; attempt < 40; attempt++) {
    const sx = int(r, 0, SIZE - 1);
    const sy = int(r, 0, SIZE - 1);
    const p1 = { x: sx + dx1 * leg, y: sy + dy1 * leg };
    const p2 = { x: p1.x + dx2 * leg, y: p1.y + dy2 * leg };
    const p3 = { x: p2.x + dx3 * leg, y: p2.y + dy3 * leg };
    const ok = (p: Pos) => p.x >= 0 && p.y >= 0 && p.x < SIZE && p.y < SIZE;
    if (!ok(p1) || !ok(p2)) continue;
    if (useTwoFns && !ok(p3)) continue;

    const goal = useTwoFns ? p3 : p2;
    const fns: FunctionTable = useTwoFns
      ? { A: [fwd(), fwd()], B: [turnBlock(turn), fwd(), fwd()] }
      : { A: [fwd(), fwd()] };
    const prog: Block[] = useTwoFns
      ? [{ type: 'call', fn: 'A' }, { type: 'call', fn: 'B' }, { type: 'call', fn: 'B' }]
      : [{ type: 'call', fn: 'A' }, turnBlock(turn), { type: 'call', fn: 'A' }];

    const level: Level = {
      id: `gen-fn-${seed}-${Math.round(difficulty)}`,
      topicId: 'rakit',
      title: useTwoFns ? 'Rakit Paket A & B' : 'Rakit Paket A',
      phase: OLD_PHASE[phase],
      width: SIZE,
      height: SIZE,
      start: { x: sx, y: sy, dir: startDir },
      goal,
      walls: [],
      gems: [p1],
      palette: useTwoFns
        ? ['forward', turn, 'callA', 'callB']
        : ['forward', turn, 'callA'],
      functions: useTwoFns ? ['A', 'B'] : ['A'],
      optimal: totalProgramBlocks(prog, fns),
      intro: useTwoFns
        ? 'Isi Paket A (2× Maju) dan Paket B (Belok + 2× Maju), lalu panggil di Utama!'
        : 'Isi Paket A dengan 2 langkah Maju, lalu panggil dua kali dengan belokan!',
      hint: useTwoFns
        ? `Paket A: 2× Maju. Paket B: Belok ${turn === 'right' ? 'Kanan' : 'Kiri'}, 2× Maju. Utama: A, B, B.`
        : `Paket A: 2× Maju. Utama: Paket A, Belok ${turn === 'right' ? 'Kanan' : 'Kiri'}, Paket A.`,
    };
    const res = runProgram(level, prog, fns);
    if (res.success && !res.collided) {
      return {
        id: level.id,
        worldId: 'fungsi',
        kind: 'grid',
        skill: 'functions',
        objective: useTwoFns
          ? 'Merancang 2 sub-rutin modular (Paket A & Paket B)'
          : 'Memecah jalur berulang menjadi sub-rutin Paket A',
        pillarTags: ['CT', 'PS'],
        difficulty,
        curriculumPhase: phase,
        title: level.title,
        intro: level.intro,
        hint: level.hint,
        level,
      };
    }
  }
  return fallbackGrid(difficulty, seed);
}

// ---------- Conditionals (Percabangan: Jika & Jika / Selain Itu) ----------
export function generateConditionalChallenge(difficulty: number, seed: number): GridChallenge {
  const r = mulberry32(seed);
  const phase = phaseOf(difficulty);
  const dirs: (0 | 1 | 2 | 3)[] = [0, 1, 2, 3];

  if (phase === 'F' || phase === 'A') {
    const len = phase === 'F' ? int(r, 2, 3) : int(r, 3, 4);
    const dir = pick(r, dirs);
    const [dx, dy] = STEP_VEC[dir];
    const startX = dx === 1 ? 0 : dx === -1 ? SIZE - 1 : int(r, 1, SIZE - 2);
    const startY = dy === 1 ? 0 : dy === -1 ? SIZE - 1 : int(r, 1, SIZE - 2);
    const gems: Pos[] = [];
    for (let i = 1; i <= len; i++) gems.push({ x: startX + dx * i, y: startY + dy * i });
    const goal = gems[gems.length - 1];
    const solution: Block[] = [rep(len, [{ type: 'if', cond: 'ahead-gem', body: [fwd()] }])];
    const level: Level = {
      id: `gen-cond-${seed}-${Math.round(difficulty)}`,
      topicId: 'percabangan',
      title: phase === 'F' ? 'Jika Ada Permata' : 'Ikuti Permata',
      phase: OLD_PHASE[phase],
      width: SIZE,
      height: SIZE,
      start: { x: startX, y: startY, dir },
      goal,
      walls: [],
      gems,
      palette: ['forward', 'repeat', 'if'],
      conditions: ['ahead-gem'] as Condition[],
      optimal: totalProgramBlocks(solution, {}),
      intro: 'Maju hanya jika di depan ada permata! Pakai blok Jika di dalam Ulangi.',
      hint: `Ulangi ${len} kali: Jika di depan ada permata, Maju.`,
    };
    const verified = runProgram(level, solution, {});
    if (verified.success && !verified.collided) {
      return {
        id: level.id,
        worldId: 'percabangan',
        kind: 'grid',
        skill: 'conditionals',
        objective: 'Menggunakan blok kondisi Jika di dalam perulangan',
        pillarTags: ['CT', 'L'],
        difficulty,
        curriculumPhase: phase,
        title: level.title,
        intro: level.intro,
        hint: level.hint,
        level,
      };
    }
  }

  const useElse = phase === 'C';
  for (let attempt = 0; attempt < 40; attempt++) {
    const turn: 'left' | 'right' = pick(r, ['left', 'right'] as const);
    const leg1 = int(r, 2, 3);
    const leg2 = int(r, 1, 2);
    const startDir = pick(r, dirs);
    const [dx1, dy1] = STEP_VEC[startDir];
    const nextDir = ((startDir + (turn === 'right' ? 1 : 3)) % 4) as 0 | 1 | 2 | 3;
    const [dx2, dy2] = STEP_VEC[nextDir];

    const startX = int(r, 0, SIZE - 1);
    const startY = int(r, 0, SIZE - 1);
    const cornerX = startX + dx1 * leg1;
    const cornerY = startY + dy1 * leg1;
    const wallX = cornerX + dx1;
    const wallY = cornerY + dy1;
    const goalX = cornerX + dx2 * leg2;
    const goalY = cornerY + dy2 * leg2;

    const inBounds = (x: number, y: number) => x >= 0 && y >= 0 && x < SIZE && y < SIZE;
    if (!inBounds(cornerX, cornerY) || !inBounds(goalX, goalY)) continue;

    const walls: Pos[] = inBounds(wallX, wallY) ? [{ x: wallX, y: wallY }] : [];
    const gems: Pos[] = [{ x: startX + dx1, y: startY + dy1 }];
    const steps = useElse ? leg1 + 1 + leg2 : leg1 + leg2;
    const solution: Block[] = useElse
      ? [rep(steps, [{ type: 'if', cond: 'ahead-wall', body: [turnBlock(turn)], elseBody: [fwd()] }])]
      : [rep(steps, [{ type: 'if', cond: 'ahead-wall', body: [turnBlock(turn)] }, fwd()])];

    const level: Level = {
      id: `gen-cond-${seed}-${Math.round(difficulty)}`,
      topicId: 'percabangan',
      title: useElse ? 'Jika / Selain Itu' : 'Belok Saat Ada Tembok',
      phase: OLD_PHASE[phase],
      width: SIZE,
      height: SIZE,
      start: { x: startX, y: startY, dir: startDir },
      goal: { x: goalX, y: goalY },
      walls,
      gems,
      palette: useElse
        ? ['forward', 'left', 'right', 'repeat', 'ifelse']
        : ['forward', 'left', 'right', 'repeat', 'if'],
      conditions: ['ahead-wall'] as Condition[],
      optimal: totalProgramBlocks(solution, {}),
      intro: useElse
        ? `Pakai Jika / Selain Itu! Jika ada tembok belok ${turn === 'right' ? 'kanan' : 'kiri'}, selain itu maju.`
        : `Jika di depan ada tembok, belok ${turn === 'right' ? 'kanan' : 'kiri'}, lalu terus maju!`,
      hint: useElse
        ? `Ulangi ${steps} kali: Jika ada tembok → Belok ${turn === 'right' ? 'Kanan' : 'Kiri'}, Selain itu → Maju.`
        : `Ulangi ${steps} kali: Jika ada tembok → Belok ${turn === 'right' ? 'Kanan' : 'Kiri'}, lalu Maju.`,
    };
    const verify = runProgram(level, solution, {});
    if (verify.success && !verify.collided) {
      return {
        id: level.id,
        worldId: 'percabangan',
        kind: 'grid',
        skill: 'conditionals',
        objective: useElse
          ? 'Menggunakan percabangan Jika–Selain Itu di dalam perulangan'
          : 'Menghindari rintangan dengan blok kondisi Jika di dalam perulangan',
        pillarTags: ['CT', 'L', 'PS'],
        difficulty,
        curriculumPhase: phase,
        title: level.title,
        intro: level.intro,
        hint: level.hint,
        level,
      };
    }
  }

  const fallbackSol: Block[] = [
    rep(6, [{ type: 'if', cond: 'ahead-wall', body: [turnBlock('right')], elseBody: [fwd()] }]),
  ];
  const fbLevel: Level = {
    id: `gen-cond-${seed}-${Math.round(difficulty)}`,
    topicId: 'percabangan',
    title: 'Jika / Selain Itu',
    phase: OLD_PHASE[phase],
    width: SIZE,
    height: SIZE,
    start: { x: 0, y: 0, dir: 1 },
    goal: { x: 3, y: 2 },
    walls: [{ x: 4, y: 0 }],
    gems: [{ x: 2, y: 0 }],
    palette: ['forward', 'right', 'repeat', 'ifelse'],
    conditions: ['ahead-wall'],
    optimal: totalProgramBlocks(fallbackSol, {}),
    intro: 'Jika di depan ada tembok, belok kanan; selain itu maju!',
    hint: 'Ulangi 6 kali: Jika ada tembok → Belok Kanan, Selain itu → Maju.',
  };
  return {
    id: fbLevel.id,
    worldId: 'percabangan',
    kind: 'grid',
    skill: 'conditionals',
    objective: 'Menggunakan percabangan Jika–Selain Itu di dalam perulangan',
    pillarTags: ['CT', 'L', 'PS'],
    difficulty,
    curriculumPhase: phase,
    title: fbLevel.title,
    intro: fbLevel.intro,
    hint: fbLevel.hint,
    level: fbLevel,
  };
}

// ---------- 6. Matematika: Pecahan (Bilangan — 6 themes & equivalent fractions) ----------
export function generateFractionChallenge(difficulty: number, seed: number): FractionChallenge {
  const r = mulberry32(seed);
  const phase = phaseOf(difficulty);
  const base = {
    id: `gen-frac-${seed}-${Math.round(difficulty)}`,
    worldId: 'pecahan',
    skill: 'math-fraction' as SkillTag,
    difficulty,
    curriculumPhase: phase,
    kind: 'mathdata' as const,
    subMode: 'fraction' as const,
    pillarTags: ['M', 'PS'] as ('M' | 'PS')[],
  };

  if (phase === 'F') {
    const totalParts = pick(r, [2, 4]);
    const targetParts = totalParts === 2 ? 1 : pick(r, [1, 2]);
    const emoji = pick(r, ['🍕', '🍰', '🍫', '🍉', '🥧', '🍪']);
    return {
      ...base,
      title: 'Bagi Sama Rata',
      objective: 'Memahami konsep berbagi sama rata dan pecahan dasar',
      totalParts,
      targetParts,
      promptLabel: targetParts === 1 && totalParts === 2 ? 'Setengah (1/2)' : `${targetParts}/${totalParts}`,
      unitEmoji: emoji,
      visual: 'pizza',
      intro: `Ketuk potongan agar tepat ${targetParts} dari ${totalParts} bagian terisi!`,
      hint: `Hitung ${targetParts} potongan lalu tekan Cek Jawaban.`,
    };
  }

  if (phase === 'A') {
    const totalParts = pick(r, [3, 4, 5]);
    const targetParts = int(r, 1, totalParts - 1);
    const emoji = pick(r, ['🍕', '🍫', '⭐', '🍰', '🔋']);
    return {
      ...base,
      title: 'Pecahan Bagian',
      objective: 'Membentuk pecahan satuan dan bukan satuan secara visual',
      totalParts,
      targetParts,
      promptLabel: `${targetParts}/${totalParts}`,
      unitEmoji: emoji,
      visual: totalParts <= 4 && r() < 0.4 ? 'pizza' : 'bar',
      intro: `Isi tepat ${targetParts}/${totalParts} bagian!`,
      hint: `Ketuk ${targetParts} bagian dari ${totalParts} bagian yang ada.`,
    };
  }

  if (phase === 'B') {
    const pairs = [
      { total: 6, target: 3, label: '1/2 = ?/6' },
      { total: 6, target: 2, label: '1/3 = ?/6' },
      { total: 6, target: 4, label: '2/3 = ?/6' },
      { total: 8, target: 4, label: '1/2 = ?/8' },
      { total: 8, target: 2, label: '1/4 = ?/8' },
    ];
    const p = pick(r, pairs);
    return {
      ...base,
      title: 'Pecahan Senilai',
      objective: `Menentukan pecahan senilai (${p.label})`,
      totalParts: p.total,
      targetParts: p.target,
      promptLabel: p.label,
      unitEmoji: pick(r, ['🟦', '🔋', '💎']),
      visual: 'bar',
      intro: `Isi kotak yang senilai dengan ${p.label}!`,
      hint: `Dari ${p.total} bagian sama besar, pilih tepat ${p.target} bagian.`,
    };
  }

  const pairs = [
    { total: 8, target: 6, label: '3/4 = ?/8' },
    { total: 8, target: 2, label: '1/4 = ?/8' },
    { total: 8, target: 4, label: '2/4 = ?/8' },
    { total: 6, target: 4, label: '2/3 = ?/6' },
  ];
  const p = pick(r, pairs);
  return {
    ...base,
    title: 'Rasio Pecahan Senilai',
    objective: `Menentukan pecahan senilai (${p.label})`,
    totalParts: p.total,
    targetParts: p.target,
    promptLabel: p.label,
    unitEmoji: pick(r, ['🟦', '⚡', '💎']),
    visual: 'bar',
    intro: `Ada ${p.total} bagian sama besar. Warnai bagian yang senilai (${p.label})!`,
    hint: `Pilih tepat ${p.target} dari ${p.total} bagian.`,
  };
}

// ---------- 7. Matematika: Pengukuran & Takaran (4 liquid themes & multi-step) ----------
export function generateMeasureChallenge(difficulty: number, seed: number): MeasureChallenge {
  const r = mulberry32(seed);
  const phase = phaseOf(difficulty);
  const liquids = [
    { color: '#38bdf8', emoji: '💧', name: 'air' },
    { color: '#fb923c', emoji: '🍊', name: 'jus jeruk' },
    { color: '#facc15', emoji: '🍯', name: 'madu' },
    { color: '#a855f7', emoji: '🍇', name: 'jus anggur' },
  ];
  const liq = pick(r, liquids);
  const base = {
    id: `gen-meas-${seed}-${Math.round(difficulty)}`,
    worldId: 'takaran',
    skill: 'math-measure' as SkillTag,
    difficulty,
    curriculumPhase: phase,
    kind: 'mathdata' as const,
    subMode: 'measure' as const,
    pillarTags: ['M', 'PS'] as ('M' | 'PS')[],
    liquidColor: liq.color,
    goalEmoji: liq.emoji,
  };

  if (phase === 'F') {
    const unit = pick(r, ['gelas', 'sendok']);
    const targetAmount = int(r, 2, 5);
    return {
      ...base,
      title: `Takar ${targetAmount} ${unit}`,
      objective: 'Mengukur volume menggunakan satuan tidak baku',
      unit,
      maxLevel: 6,
      startAmount: 0,
      targetAmount,
      cups: [
        { id: 'c1', label: `+1 ${unit}`, amount: 1, icon: '🥛' },
        { id: 'c2', label: `+2 ${unit}`, amount: 2, icon: '🫗' },
      ],
      intro: `Tuangkan ${liq.name} sampai tepat ${targetAmount} ${unit} di wadah!`,
      hint: `Hitung tiap tuangan sampai garis ${targetAmount} ${unit}.`,
    };
  }

  if (phase === 'A') {
    const startAmount = r() < 0.35 ? 100 : 0;
    const targetAmount = pick(r, [300, 400, 500, 600, 700]);
    return {
      ...base,
      title: `Takar ${targetAmount} ml`,
      objective: 'Mengukur volume baku (ml) dengan penjumlahan kelipatan 100',
      unit: 'ml',
      maxLevel: 800,
      startAmount,
      targetAmount,
      cups: [
        { id: 'c100', label: '+100 ml', amount: 100, icon: '🥛' },
        { id: 'c200', label: '+200 ml', amount: 200, icon: '🫗' },
      ],
      intro:
        startAmount > 0
          ? `Wadah sudah berisi ${startAmount} ml. Tambahkan sampai tepat ${targetAmount} ml!`
          : `Tuangkan ${liq.name} sampai tepat ${targetAmount} ml di gelas ukur!`,
      hint: `Gabungkan takaran 200 ml dan 100 ml hingga garis ${targetAmount} ml.`,
    };
  }

  if (phase === 'B') {
    const drainMode = r() < 0.45;
    if (drainMode) {
      const startAmount = pick(r, [600, 700]);
      const targetAmount = pick(r, [350, 450]);
      return {
        ...base,
        title: 'Kurangi Kelebihan',
        objective: 'Menggunakan pengurangan & penjumlahan takaran untuk mencapai target',
        unit: 'ml',
        maxLevel: 800,
        startAmount,
        targetAmount,
        cups: [
          { id: 'p50', label: '+50 ml', amount: 50, icon: '🥛' },
          { id: 'm100', label: '-100 ml', amount: -100, icon: '🚰' },
          { id: 'm200', label: '-200 ml', amount: -200, icon: '🪣' },
        ],
        intro: `Wadah kelebihan (${startAmount} ml)! Kurangi sampai tepat ${targetAmount} ml.`,
        hint: `Gunakan -200 ml, -100 ml, dan +50 ml sampai tepat ${targetAmount} ml.`,
      };
    }
    const startAmount = pick(r, [100, 200]);
    const targetAmount = pick(r, [450, 550, 650]);
    return {
      ...base,
      title: 'Atur Takaran',
      objective: 'Mengatur volume dengan kombinasi tambah dan kurang',
      unit: 'ml',
      maxLevel: 800,
      startAmount,
      targetAmount,
      cups: [
        { id: 'p200', label: '+200 ml', amount: 200, icon: '🫗' },
        { id: 'p50', label: '+50 ml', amount: 50, icon: '🥛' },
        { id: 'm100', label: '-100 ml', amount: -100, icon: '🚰' },
      ],
      intro: `Wadah sudah terisi ${startAmount} ml. Atur sampai tepat ${targetAmount} ml!`,
      hint: `Kamu bisa menambah (+200, +50) atau mengurangi (-100) agar pas ${targetAmount} ml.`,
    };
  }

  const startAmount = pick(r, [150, 250]);
  const targetAmount = pick(r, [525, 625, 725]);
  return {
    ...base,
    title: 'Takaran Presisi',
    objective: 'Merencanakan kombinasi multi-langkah satuan 250, 75, dan -100 ml',
    unit: 'ml',
    maxLevel: 900,
    startAmount,
    targetAmount,
    cups: [
      { id: 'p250', label: '+250 ml', amount: 250, icon: '🫗' },
      { id: 'p75', label: '+75 ml', amount: 75, icon: '🥛' },
      { id: 'm100', label: '-100 ml', amount: -100, icon: '🚰' },
    ],
    intro: `Wadah terisi ${startAmount} ml. Rencanakan langkah agar tepat ${targetAmount} ml!`,
    hint: `Hitung selisih ${targetAmount} − ${startAmount}, lalu cari kombinasi takaran yang pas.`,
  };
}

// ---------- 8. Analisis Data & Grafik (8 themes & 6 question types) ----------
const CHART_THEMES = [
  {
    title: 'Hasil Panen Kebun',
    items: [
      { id: 'apel', label: 'Apel', emoji: '🍎', color: '#f87171' },
      { id: 'pisang', label: 'Pisang', emoji: '🍌', color: '#facc15' },
      { id: 'anggur', label: 'Anggur', emoji: '🍇', color: '#a78bfa' },
    ],
  },
  {
    title: 'Koleksi Buku Kelas',
    items: [
      { id: 'cerita', label: 'Cerita', emoji: '📕', color: '#fb923c' },
      { id: 'komik', label: 'Komik', emoji: '📗', color: '#34d399' },
      { id: 'teka', label: 'Teka-teki', emoji: '📘', color: '#60a5fa' },
    ],
  },
  {
    title: 'Permainan Favorit',
    items: [
      { id: 'bola', label: 'Bola', emoji: '⚽', color: '#38bdf8' },
      { id: 'sepeda', label: 'Sepeda', emoji: '🚲', color: '#fbbf24' },
      { id: 'catur', label: 'Catur', emoji: '♟️', color: '#a78bfa' },
    ],
  },
  {
    title: 'Cuaca Minggu Ini',
    items: [
      { id: 'cerah', label: 'Cerah', emoji: '☀️', color: '#fbbf24' },
      { id: 'berawan', label: 'Berawan', emoji: '⛅', color: '#60a5fa' },
      { id: 'hujan', label: 'Hujan', emoji: '🌧️', color: '#38bdf8' },
    ],
  },
  {
    title: 'Hewan Peliharaan',
    items: [
      { id: 'kucing', label: 'Kucing', emoji: '🐱', color: '#fb923c' },
      { id: 'kelinci', label: 'Kelinci', emoji: '🐰', color: '#f472b6' },
      { id: 'ikan', label: 'Ikan', emoji: '🐟', color: '#38bdf8' },
    ],
  },
  {
    title: 'Es Krim Kesukaan',
    items: [
      { id: 'cokelat', label: 'Cokelat', emoji: '🍫', color: '#b45309' },
      { id: 'stroberi', label: 'Stroberi', emoji: '🍓', color: '#fb7185' },
      { id: 'mangga', label: 'Mangga', emoji: '🥭', color: '#facc15' },
    ],
  },
  {
    title: 'Cara ke Sekolah',
    items: [
      { id: 'jalan', label: 'Jalan', emoji: '🚶', color: '#34d399' },
      { id: 'sepeda', label: 'Sepeda', emoji: '🚲', color: '#60a5fa' },
      { id: 'bus', label: 'Bus', emoji: '🚌', color: '#fbbf24' },
    ],
  },
  {
    title: 'Bintang Kelas',
    items: [
      { id: 'senin', label: 'Senin', emoji: '⭐', color: '#fbbf24' },
      { id: 'selasa', label: 'Selasa', emoji: '⭐', color: '#38bdf8' },
      { id: 'rabu', label: 'Rabu', emoji: '⭐', color: '#34d399' },
    ],
  },
];

export function generateChartChallenge(difficulty: number, seed: number): ChartChallenge {
  const r = mulberry32(seed);
  const phase = phaseOf(difficulty);
  const theme = pick(r, CHART_THEMES);
  const base = {
    id: `gen-chart-${seed}-${Math.round(difficulty)}`,
    worldId: 'data',
    skill: 'data-chart' as SkillTag,
    difficulty,
    curriculumPhase: phase,
    kind: 'mathdata' as const,
    subMode: 'chart' as const,
    pillarTags: ['M', 'L', 'PS'] as ('M' | 'L' | 'PS')[],
    chartTitle: theme.title,
  };

  if (phase === 'F') {
    const vals = shuffle(r, [2, 4, 6]);
    const bars = theme.items.map((it, i) => ({ ...it, value: vals[i] }));
    const askMax = r() < 0.55;
    const sorted = [...bars].sort((a, b) => (askMax ? b.value - a.value : a.value - b.value));
    const ans = sorted[0];
    return {
      ...base,
      title: 'Baca Piktogram',
      objective: 'Membandingkan banyaknya benda dari piktogram',
      showIcons: true,
      bars,
      question: askMax ? 'Mana yang PALING BANYAK?' : 'Mana yang PALING SEDIKIT?',
      choices: bars.map((b) => ({ id: b.id, label: b.label, emoji: b.emoji })),
      answerId: ans.id,
      intro: 'Lihat gambar grafik! Pilih batang yang sesuai pertanyaan.',
      hint: askMax ? 'Cari tumpukan gambar yang paling tinggi.' : 'Cari tumpukan gambar yang paling pendek.',
    };
  }

  if (phase === 'A') {
    const vals = shuffle(r, [3, 5, 7]);
    const bars = theme.items.map((it, i) => ({ ...it, value: vals[i] }));
    const target = pick(r, bars);
    const numOpts = shuffle(r, [target.value, ...distractors(r, target.value, 3)]);
    return {
      ...base,
      title: 'Hitung Data',
      objective: 'Membaca nilai spesifik dari piktogram batang',
      showIcons: true,
      bars,
      question: `Ada berapa banyak ${target.label} ${target.emoji}?`,
      choices: numOpts.map((v) => ({ id: `n${v}`, label: String(v) })),
      answerId: `n${target.value}`,
      intro: 'Hitung data pada grafik lalu pilih angka yang benar!',
      hint: `Hitung jumlah ikon pada batang ${target.label}.`,
    };
  }

  const vals = phase === 'B' ? shuffle(r, [4, 7, 11]) : shuffle(r, [6, 10, 15]);
  const bars = theme.items.map((it, i) => ({ ...it, value: vals[i] }));
  const sorted = [...bars].sort((a, b) => b.value - a.value);
  const qType = phase === 'B' ? pick(r, ['diff', 'pair-sum'] as const) : pick(r, ['diff', 'total', 'pair-sum'] as const);

  if (qType === 'diff') {
    const diff = sorted[0].value - sorted[2].value;
    const opts = shuffle(r, [diff, ...distractors(r, diff, 3)]);
    return {
      ...base,
      title: 'Selisih Data',
      objective: 'Menghitung selisih dua kategori pada diagram batang',
      showIcons: false,
      bars,
      question: `Berapa SELISIH ${sorted[0].label} dan ${sorted[2].label}?`,
      choices: opts.map((v) => ({ id: `n${v}`, label: String(v) })),
      answerId: `n${diff}`,
      intro: 'Bandingkan batang tertinggi dan terendah untuk mencari selisihnya!',
      hint: `Kurangkan ${sorted[0].value} − ${sorted[2].value} = berapa?`,
    };
  }
  if (qType === 'pair-sum') {
    const pair = shuffle(r, bars).slice(0, 2);
    const sum = pair[0].value + pair[1].value;
    const opts = shuffle(r, [sum, ...distractors(r, sum, 3)]);
    return {
      ...base,
      title: 'Gabung Dua Data',
      objective: 'Menjumlahkan dua kategori tertentu pada diagram batang',
      showIcons: false,
      bars,
      question: `Berapa jumlah ${pair[0].label} DAN ${pair[1].label}?`,
      choices: opts.map((v) => ({ id: `n${v}`, label: String(v) })),
      answerId: `n${sum}`,
      intro: `Jumlahkan hanya batang ${pair[0].label} dan ${pair[1].label}!`,
      hint: `Hitung ${pair[0].value} + ${pair[1].value}.`,
    };
  }
  const total = bars.reduce((s, b) => s + b.value, 0);
  const opts = shuffle(r, [total, ...distractors(r, total, 3)]);
  return {
    ...base,
    title: 'Total Data Grafik',
    objective: 'Menghitung total keseluruhan data lintas seluruh batang grafik',
    showIcons: false,
    bars,
    question: 'Berapa TOTAL seluruh data pada grafik?',
    choices: opts.map((v) => ({ id: `n${v}`, label: String(v) })),
    answerId: `n${total}`,
    intro: 'Jumlahkan seluruh nilai batang untuk mendapatkan total data!',
    hint: `Hitung ${bars.map((b) => b.value).join(' + ')}.`,
  };
}

// ---------- Adaptive entry point ----------
export function generateAdaptiveChallenge(
  profile: PlayerSkillProfile,
  opts?: { skill?: SkillTag; seed?: number; override?: 'bridge' | 'stretch'; allowed?: SkillTag[] },
): Challenge {
  const seed = opts?.seed ?? Math.floor(Math.random() * 2_000_000_000);
  const pickRng = mulberry32(seed ^ 0x9e3779b9);
  const skill = opts?.skill ?? pickNextAdaptiveSkill(profile, opts?.allowed, pickRng);
  const difficulty = pickTargetDifficulty(profile, skill, opts?.override);
  let ch: Challenge;
  switch (skill) {
    case 'pattern':
      ch = generatePatternChallenge(difficulty, seed);
      break;
    case 'math-balance':
      ch = generateBalanceChallenge(difficulty, seed);
      break;
    case 'math-fraction':
      ch = generateFractionChallenge(difficulty, seed);
      break;
    case 'math-measure':
      ch = generateMeasureChallenge(difficulty, seed);
      break;
    case 'logic':
      ch = generateLogicChallenge(difficulty, seed);
      break;
    case 'data-chart':
      ch = generateChartChallenge(difficulty, seed);
      break;
    case 'conditionals':
      ch = generateConditionalChallenge(difficulty, seed);
      break;
    case 'functions':
      ch = generateFunctionChallenge(difficulty, seed);
      break;
    case 'debugging':
      ch = generateDebugChallenge(difficulty, seed);
      break;
    default:
      ch = { ...generateGridChallenge(difficulty, seed), skill };
      break;
  }
  return { ...ch, isAdaptive: true };
}
