// Procedural challenge generators. Deterministic per (difficulty, seed) and verified by construction/solver.
import type { Block, Level, Phase, Pos } from './engine.ts';
import { runProgram } from './engine.ts';
import { totalProgramBlocks } from './program.ts';
import type { PlayerSkillProfile } from './adaptive.ts';
import { pickNextAdaptiveSkill, pickTargetDifficulty, ratingToRank } from './adaptive.ts';
import type {
  BalanceChallenge,
  BalanceChoice,
  BalanceToken,
  Challenge,
  CurriculumPhase,
  DeduceAttr,
  DeduceCandidate,
  DeduceRule,
  GridChallenge,
  LogicChallenge,
  LogicDeduceChallenge,
  LogicSortChallenge,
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

/** Numeric distractors near the target, unique and >= min. */
function distractors(r: Rng, target: number, count: number, min = 1): number[] {
  const offsets = shuffle(r, [-3, -2, -1, 1, 2, 3, 4, -4]);
  const out: number[] = [];
  for (const o of offsets) {
    const v = target + o;
    if (v >= min && v !== target && !out.includes(v)) out.push(v);
    if (out.length === count) return out;
  }
  let v = target + 5;
  while (out.length < count) out.push(v++);
  return out;
}

function numberChoices(r: Rng, target: number, total: number, emoji?: string): BalanceChoice[] {
  const vals = shuffle(r, [target, ...distractors(r, target, total - 1)]);
  return vals.map((v) => ({ id: `c${v}`, label: String(v), emoji, value: v }));
}

// ---------- Balance (Timbangan Awan) ----------
export function generateBalanceChallenge(difficulty: number, seed: number): BalanceChallenge {
  const r = mulberry32(seed);
  const phase = phaseOf(difficulty);
  const base = {
    id: `gen-balance-${seed}-${Math.round(difficulty)}`,
    worldId: 'matematika',
    skill: 'math-balance' as SkillTag,
    difficulty,
    curriculumPhase: phase,
    kind: 'balance' as const,
  };

  if (phase === 'F') {
    const emoji = pick(r, ['🍎', '⭐', '🍌', '🐟']);
    const right = int(r, 1, 3);
    const left = int(r, right + 1, 6);
    const target = left - right;
    return {
      ...base,
      title: 'Timbangan Buah',
      mode: 'add-weights',
      leftTokens: [{ kind: 'objects', emoji, count: left }],
      rightTokens: [{ kind: 'objects', emoji, count: right }],
      choices: numberChoices(r, target, 4, emoji),
      maxSlots: 1,
      targetAnswer: target,
      intro: `Timbangan miring! Tambahkan ${emoji} di kanan sampai seimbang.`,
      hint: `Hitung ${emoji} di kiri dan kanan. Kurang berapa di kanan?`,
    };
  }

  if (phase === 'A') {
    const a = int(r, 3, 9);
    const b = int(r, 3, 9);
    const left = a + b;
    const right = int(r, 2, Math.min(left - 2, 11));
    const target = left - right;
    return {
      ...base,
      title: 'Timbangan Angka',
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
    const times = int(r, 2, 5);
    const each = int(r, 2, 6);
    const left = times * each;
    const right = int(r, 1, left - 2);
    const target = left - right;
    return {
      ...base,
      title: 'Timbangan Kelompok',
      mode: 'add-weights',
      leftTokens: [{ kind: 'group', times, each, emoji: '📦' }],
      rightTokens: [{ kind: 'number', value: right }],
      choices: numberChoices(r, target, 4),
      maxSlots: 1,
      targetAnswer: target,
      intro: `${times} kelompok, isi tiap kelompok ${each}. Seimbangkan timbangannya!`,
      hint: `${times} × ${each} = ${left}. Lalu ${left} − ${right} = berapa?`,
    };
  }

  const coeff = int(r, 1, 2);
  const hidden = int(r, 2, 9);
  const k = int(r, 1, 9);
  const total = coeff * hidden + k;
  const mystery: BalanceToken = { kind: 'mystery', coeff, hiddenValue: hidden };
  return {
    ...base,
    title: 'Kotak Misteri',
    mode: 'solve-mystery',
    leftTokens: [mystery, { kind: 'number', value: k }],
    rightTokens: [{ kind: 'number', value: total }],
    choices: numberChoices(r, hidden, 4, '📦'),
    maxSlots: 1,
    targetAnswer: hidden,
    intro: 'Berapa isi kotak 📦? Cari angka yang membuat timbangan seimbang.',
    hint:
      coeff === 1
        ? `📦 + ${k} = ${total}. Berapa isi 📦?`
        : `2 kotak + ${k} = ${total}. Dua kotak beratnya ${total - k}. Satu kotak?`,
  };
}

// ---------- Pattern (Jembatan Pola) ----------
const SHAPES: { shape: NonNullable<PatternTile['shape']>; label: string }[] = [
  { shape: 'circle', label: 'bulat' },
  { shape: 'square', label: 'kotak' },
  { shape: 'triangle', label: 'segitiga' },
  { shape: 'star', label: 'bintang' },
];
const COLORS = ['#ff6b6b', '#4dabf7', '#51cf66', '#fcc419'];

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
  return { ...base, title, sequence, choices: shuffle(r, pool.slice(0, Math.max(want, gaps.length))), answers, intro, hint };
}

export function generatePatternChallenge(difficulty: number, seed: number): PatternChallenge {
  const r = mulberry32(seed);
  const phase = phaseOf(difficulty);
  const base = {
    id: `gen-pattern-${seed}-${Math.round(difficulty)}`,
    worldId: 'pola',
    skill: 'pattern' as SkillTag,
    difficulty,
    curriculumPhase: phase,
    kind: 'pattern' as const,
  };

  if (phase === 'F') {
    const kind = pick(r, ['AB', 'ABC', 'AAB'] as const);
    const shapesOrder = shuffle(r, [0, 1, 2, 3]);
    const colorsOrder = shuffle(r, [0, 1, 2, 3]);
    const tiles = [0, 1, 2].map((i) => shapeTile(shapesOrder[i], colorsOrder[i]));
    const unit: number[] = kind === 'AB' ? [0, 1] : kind === 'ABC' ? [0, 1, 2] : [0, 0, 1];
    const full = Array.from({ length: 6 }, (_, i) => tiles[unit[i % unit.length]]);
    const gap = pick(r, [4, 5]);
    const spare = shapeTile(shapesOrder[3], colorsOrder[3]);
    const extra = [...tiles.filter((t) => t.id !== full[gap].id), spare];
    return finishPattern(
      r,
      base,
      full,
      [gap],
      extra,
      'Jembatan Bentuk',
      'Jembatannya ada yang bolong. Pilih ubin yang pas supaya pola tidak putus!',
      'Lihat ubin yang berulang. Ubin apa yang datang berikutnya?',
    );
  }

  const nums = (a: number[]) => a.map(numTile);

  if (phase === 'A') {
    const step = pick(r, [2, 3, 4, 5, 10]);
    const start = int(r, 1, 10);
    const seq = Array.from({ length: 5 }, (_, i) => start + i * step);
    const gap = pick(r, [3, 4]);
    const answer = seq[gap];
    const extra = nums(distractors(r, answer, 3));
    return finishPattern(
      r,
      base,
      nums(seq),
      [gap],
      extra,
      'Jembatan Angka',
      'Lengkapi jembatan angka. Angka naik dengan lompatan yang sama!',
      `Setiap ubin naik ${step}. Berapa angka yang hilang?`,
    );
  }

  if (phase === 'B') {
    const kind = pick(r, ['down', 'double', 'grow'] as const);
    let seq: number[];
    let hint: string;
    let gap = pick(r, [3, 4]);
    if (kind === 'down') {
      const step = int(r, 2, 5);
      const start = int(r, 22, 40);
      seq = Array.from({ length: 5 }, (_, i) => start - i * step);
      hint = `Angkanya turun ${step} setiap ubin.`;
    } else if (kind === 'double') {
      const start = int(r, 1, 3);
      seq = Array.from({ length: 5 }, (_, i) => start * 2 ** i);
      hint = 'Setiap angka dikali 2 untuk jadi angka berikutnya.';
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
      base,
      nums(seq),
      [gap],
      nums(distractors(r, answer, 3)),
      'Jembatan Pola Tumbuh',
      'Temukan aturan pola, lalu isi ubin yang hilang.',
      hint,
    );
  }

  const kind = pick(r, ['x2p1', 'alt', 'fib'] as const);
  let seq: number[];
  let hint: string;
  if (kind === 'x2p1') {
    const start = int(r, 1, 3);
    seq = [start];
    for (let i = 0; i < 5; i++) seq.push(seq[i] * 2 + 1);
    hint = 'Setiap angka dikali 2, lalu ditambah 1.';
  } else if (kind === 'alt') {
    const a = int(r, 1, 4);
    const b = int(r, 5, 9);
    seq = [int(r, 1, 5)];
    for (let i = 0; i < 5; i++) seq.push(seq[i] + (i % 2 === 0 ? a : b));
    hint = `Naik bergantian: +${a}, lalu +${b}, lalu +${a}, ...`;
  } else {
    const a = int(r, 1, 3);
    const b = int(r, 1, 3);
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
    base,
    nums(seq),
    gaps,
    extra,
    'Jembatan Rahasia',
    'Dua ubin hilang! Temukan aturan polanya dan isi keduanya.',
    hint,
  );
}

// ---------- Logic ----------
const SHAPE_EMOJI = {
  redCircle: { emoji: '🔴', label: 'Bulat merah', circle: true, red: true },
  blueCircle: { emoji: '🔵', label: 'Bulat biru', circle: true, red: false },
  greenCircle: { emoji: '🟢', label: 'Bulat hijau', circle: true, red: false },
  redSquare: { emoji: '🟥', label: 'Kotak merah', circle: false, red: true },
  blueSquare: { emoji: '🟦', label: 'Kotak biru', circle: false, red: false },
  greenSquare: { emoji: '🟩', label: 'Kotak hijau', circle: false, red: false },
} as const;
type ShapeKey = keyof typeof SHAPE_EMOJI;
const SHAPE_KEYS = Object.keys(SHAPE_EMOJI) as ShapeKey[];
const CARD_BG = '#fff8e1';

function sortBase(difficulty: number, seed: number) {
  return {
    id: `gen-logic-${seed}-${Math.round(difficulty)}`,
    worldId: 'logika',
    skill: 'logic' as SkillTag,
    difficulty,
    curriculumPhase: phaseOf(difficulty),
    kind: 'logic' as const,
    subMode: 'sort' as const,
  };
}

/** Picks n items so that both bins are used. */
function pickBalancedKeys(r: Rng, n: number, isLeft: (k: ShapeKey) => boolean): ShapeKey[] {
  const lefts = SHAPE_KEYS.filter(isLeft);
  const rights = SHAPE_KEYS.filter((k) => !isLeft(k));
  const out: ShapeKey[] = [pick(r, lefts), pick(r, rights)];
  while (out.length < n) out.push(pick(r, SHAPE_KEYS));
  return shuffle(r, out);
}

function deduceChallenge(difficulty: number, seed: number, r: Rng): LogicDeduceChallenge {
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
  ];
  const ITEMS = [
    { v: '🎈', t: 'balon' },
    { v: '🍎', t: 'apel' },
    { v: '⚽', t: 'bola' },
  ];
  const attrOf = (c: DeduceCandidate, a: DeduceAttr) => c.attrs[a];
  const nameOf = (a: DeduceAttr, v: string) =>
    a === 'hat'
      ? HATS.find((h) => h.v === v)!.t
      : a === 'item'
        ? ITEMS.find((i) => i.v === v)!.t
        : ANIMALS.find((x) => x.emoji === v)!.label;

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
    const attrs: DeduceAttr[] = ['hat', 'item', 'animal'];
    const rules: DeduceRule[] = [];
    // One clue per attribute, each true for the answer; negative clues pick a value the answer lacks.
    for (const a of shuffle(r, attrs)) {
      const positive = r() < 0.55 && a !== 'animal';
      if (positive) rules.push({ attr: a, value: attrOf(answer, a), negate: false });
      else {
        const others = cands.map((c) => attrOf(c, a)).filter((v) => v !== attrOf(answer, a));
        if (others.length === 0) {
          rules.push({ attr: a, value: attrOf(answer, a), negate: false });
        } else rules.push({ attr: a, value: pick(r, others), negate: true });
      }
    }
    const matching = cands.filter((c) => rules.every((ru) => (attrOf(c, ru.attr) === ru.value) !== ru.negate));
    if (matching.length === 1 && matching[0].id === answer.id) result = { cands, answer, rules };
  }

  if (!result) {
    // Guaranteed fallback: unique (hat, item) pairs, clues hat + item + "not animal".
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
      { attr: 'animal', value: other.attrs.animal, negate: true },
    ];
    result = { cands, answer, rules };
  }

  const { cands, answer, rules } = result;
  const clues = rules.map((ru) => {
    const name = nameOf(ru.attr, ru.value);
    if (ru.attr === 'animal') {
      return { icon: `🚫${ru.value}`, text: `Dia bukan ${name}.` };
    }
    const verb = ru.attr === 'hat' ? 'memakai' : 'membawa';
    return ru.negate
      ? { icon: `🚫${ru.value}`, text: `Dia tidak ${verb} ${name}.` }
      : { icon: ru.value, text: `Dia ${verb} ${name}.` };
  });
  return {
    id: `gen-logic-${seed}-${Math.round(difficulty)}`,
    worldId: 'logika',
    skill: 'logic',
    difficulty,
    curriculumPhase: phaseOf(difficulty),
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
  const r = mulberry32(seed);
  const phase = phaseOf(difficulty);
  if (phase === 'C') return deduceChallenge(difficulty, seed, r);

  const base = sortBase(difficulty, seed);
  const mkItems = (keys: ShapeKey[], isLeft: (k: ShapeKey) => boolean): SortItem[] =>
    keys.map((k, i) => ({
      id: `i${i}-${k}`,
      emoji: SHAPE_EMOJI[k].emoji,
      label: SHAPE_EMOJI[k].label,
      colorBg: CARD_BG,
      targetBin: isLeft(k) ? 'left' : 'right',
    }));

  if (phase === 'F') {
    const isLeft = (k: ShapeKey) => SHAPE_EMOJI[k].circle;
    const keys = pickBalancedKeys(r, 4, isLeft);
    const ch: LogicSortChallenge = {
      ...base,
      title: 'Sortir Bentuk',
      ruleBadge: '⚪',
      ruleText: 'Bulat ke kiri, kotak ke kanan. Warna tidak penting!',
      leftBinLabel: 'Bulat',
      leftBinIcon: '⚪',
      rightBinLabel: 'Kotak',
      rightBinIcon: '⬜',
      items: mkItems(keys, isLeft),
      intro: 'Pisahkan benda berdasarkan bentuknya. Abaikan warnanya ya!',
      hint: 'Lihat bentuknya saja: bulat atau kotak?',
    };
    return ch;
  }

  if (phase === 'A') {
    const mode = pick(r, ['gt', 'parity'] as const);
    const nums = shuffle(r, Array.from({ length: 12 }, (_, i) => i + 1));
    let isLeftNum: (n: number) => boolean;
    let rule: { text: string; l: string; rr: string; li: string; ri: string; hint: string };
    if (mode === 'gt') {
      const t = int(r, 4, 7);
      isLeftNum = (n) => n > t;
      rule = {
        text: `Angka lebih dari ${t} ke kiri. Selain itu ke kanan.`,
        l: `Lebih dari ${t}`,
        rr: `${t} atau kurang`,
        li: '⬆️',
        ri: '⬇️',
        hint: `Bandingkan dengan ${t}. Lebih besar dari ${t}?`,
      };
    } else {
      isLeftNum = (n) => n % 2 === 0;
      rule = {
        text: 'Angka genap ke kiri, angka ganjil ke kanan.',
        l: 'Genap',
        rr: 'Ganjil',
        li: '2️⃣',
        ri: '1️⃣',
        hint: 'Genap bisa dibagi dua sama rata: 2, 4, 6, ...',
      };
    }
    const lefts = nums.filter(isLeftNum);
    const rights = nums.filter((n) => !isLeftNum(n));
    const chosen = shuffle(r, [lefts[0], rights[0], lefts[1], rights[1]]);
    return {
      ...base,
      title: 'Sortir Angka',
      ruleBadge: '🔢',
      ruleText: rule.text,
      leftBinLabel: rule.l,
      leftBinIcon: rule.li,
      rightBinLabel: rule.rr,
      rightBinIcon: rule.ri,
      items: chosen.map((n, i) => ({
        id: `i${i}-${n}`,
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

  // phase B: DAN / BUKAN
  const mode = pick(r, ['and', 'not'] as const);
  if (mode === 'and') {
    const isLeft = (k: ShapeKey) => SHAPE_EMOJI[k].circle && SHAPE_EMOJI[k].red;
    const keys = pickBalancedKeys(r, 5, isLeft);
    return {
      ...base,
      title: 'Gerbang DAN',
      ruleBadge: '🔴',
      ruleText: 'Hanya yang BULAT dan MERAH boleh ke kiri. Sisanya ke kanan.',
      leftBinLabel: 'Bulat DAN merah',
      leftBinIcon: '✅',
      rightBinLabel: 'Bukan itu',
      rightBinIcon: '❌',
      items: mkItems(keys, isLeft),
      intro: 'Dua syarat sekaligus! Benda harus bulat dan merah.',
      hint: 'Cek dua hal: apakah bulat? apakah merah? Keduanya harus ya.',
    };
  }
  const isLeft = (k: ShapeKey) => SHAPE_EMOJI[k].circle;
  const keys = pickBalancedKeys(r, 5, isLeft);
  return {
    ...base,
    title: 'Gerbang BUKAN',
    ruleBadge: '🚫',
    ruleText: 'Yang BUKAN kotak ke kiri. Kotak ke kanan.',
    leftBinLabel: 'Bukan kotak',
    leftBinIcon: '✅',
    rightBinLabel: 'Kotak',
    rightBinIcon: '🟦',
    items: mkItems(keys, isLeft),
    intro: 'Hati-hati dengan kata BUKAN! Pisahkan yang bukan kotak.',
    hint: 'Kalau bentuknya bukan kotak, masuk ke kiri.',
  };
}

// ---------- Grid (robot) ----------
const fwd = (): Block => ({ type: 'forward' });
const turnBlock = (t: 'left' | 'right'): Block => ({ type: t });
const rep = (times: number, body: Block[]): Block => ({ type: 'repeat', times, body });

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
  let tr: 'left' | 'right' = pick(r, ['left', 'right'] as const);

  if (phase === 'F') {
    program = legsProgram([int(r, 2, 4)], [], false);
    palette = ['forward'];
    title = 'Jalan Lurus';
    intro = 'Bantu robot mengambil apel. Hitung langkahnya!';
    hint = 'Hitung petak sampai apel. Tambahkan blok maju sebanyak itu.';
  } else if (phase === 'A') {
    program = legsProgram([int(r, 1, 3), int(r, 1, 3)], [tr], false);
    palette = ['forward', 'left', 'right'];
    gemCount = 1;
    wallCount = int(r, 1, 2);
    title = 'Belok dan Ambil';
    intro = 'Ambil permata dulu, lalu belok menuju apel.';
    hint = 'Maju dulu, belok di sudut, lalu maju lagi. Permata ada di jalur.';
  } else if (phase === 'B') {
    if (r() < 0.5) {
      const k = int(r, 2, 4);
      program = [rep(k, [fwd(), turnBlock('right'), fwd(), turnBlock('left')])];
      title = 'Jalan Tangga';
      intro = 'Jalannya seperti tangga. Satu blok Ulangi cukup!';
      hint = 'Ulangi: maju, belok kanan, maju, belok kiri.';
    } else {
      const a = int(r, 3, 4);
      program = legsProgram([a, a], [tr], true);
      title = 'Jalan Berulang';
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

  // Tentative run to learn the path and goal.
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
    difficulty,
    curriculumPhase: phase,
    title,
    intro,
    hint,
    level,
  };
}

/** Last-resort level, always solvable. */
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

// ---------- Adaptive entry point ----------
export function generateAdaptiveChallenge(
  profile: PlayerSkillProfile,
  opts?: { skill?: SkillTag; seed?: number; override?: 'bridge' | 'stretch'; allowed?: SkillTag[] },
): Challenge {
  const skill = opts?.skill ?? pickNextAdaptiveSkill(profile, opts?.allowed);
  const difficulty = pickTargetDifficulty(profile, skill, opts?.override);
  const seed = opts?.seed ?? Math.floor(Math.random() * 2_000_000_000);
  let ch: Challenge;
  switch (skill) {
    case 'pattern':
      ch = generatePatternChallenge(difficulty, seed);
      break;
    case 'math-balance':
      ch = generateBalanceChallenge(difficulty, seed);
      break;
    case 'logic':
      ch = generateLogicChallenge(difficulty, seed);
      break;
    default:
      ch = { ...generateGridChallenge(difficulty, seed), skill };
      break;
  }
  return { ...ch, isAdaptive: true };
}
