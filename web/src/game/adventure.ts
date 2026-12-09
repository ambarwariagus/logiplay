// Adventure catalogue: 6 worlds, curated challenges, placement quiz, badges and avatar accessories.
import type { Level } from './engine.ts';
import { LEVELS } from './levels.ts';
import { numTile, shapeTile } from './generator.ts';
import type {
  BalanceChallenge,
  Challenge,
  CurriculumPhase,
  DeduceCandidate,
  DeduceRule,
  DomainId,
  GridChallenge,
  LogicDeduceChallenge,
  LogicSortChallenge,
  PatternChallenge,
  SkillTag,
} from './types.ts';

export interface WorldDef {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  themeClass: string;
  domain: DomainId;
  primarySkill: SkillTag;
  /** Skill the "Latihan Adaptif" button of this world generates challenges for. */
  adaptiveSkill: SkillTag;
  storyIntro: string;
  challenges: Challenge[];
}

// ---------- Grid levels from the original catalogue ----------
interface GridMeta {
  skill: SkillTag;
  phase: CurriculumPhase;
  difficulty: number;
  worldId: string;
  boss?: boolean;
}

const GRID_META: Record<string, GridMeta> = {
  't1-1': { skill: 'sequencing', phase: 'F', difficulty: 760, worldId: 'urutan' },
  't1-2': { skill: 'sequencing', phase: 'F', difficulty: 780, worldId: 'urutan' },
  't1-3': { skill: 'sequencing', phase: 'F', difficulty: 840, worldId: 'urutan' },
  't1-4': { skill: 'sequencing', phase: 'A', difficulty: 980, worldId: 'urutan' },
  't1-5': { skill: 'sequencing', phase: 'B', difficulty: 1140, worldId: 'urutan', boss: true },
  't2-1': { skill: 'loops', phase: 'F', difficulty: 880, worldId: 'pola' },
  't2-2': { skill: 'loops', phase: 'F', difficulty: 900, worldId: 'pola' },
  't2-3': { skill: 'loops', phase: 'A', difficulty: 1000, worldId: 'pola' },
  't2-4': { skill: 'loops', phase: 'A', difficulty: 1060, worldId: 'pola', boss: true },
  't3-1': { skill: 'functions', phase: 'A', difficulty: 1020, worldId: 'rakit' },
  't3-2': { skill: 'functions', phase: 'A', difficulty: 1060, worldId: 'rakit' },
  't3-3': { skill: 'functions', phase: 'B', difficulty: 1160, worldId: 'rakit', boss: true },
  't4-1': { skill: 'conditionals', phase: 'A', difficulty: 1040, worldId: 'logika' },
  't4-2': { skill: 'conditionals', phase: 'A', difficulty: 1080, worldId: 'logika' },
  't4-3': { skill: 'conditionals', phase: 'B', difficulty: 1200, worldId: 'logika', boss: true },
  't5-1': { skill: 'debugging', phase: 'F', difficulty: 860, worldId: 'bengkel' },
  't5-2': { skill: 'debugging', phase: 'F', difficulty: 900, worldId: 'bengkel' },
  't5-3': { skill: 'debugging', phase: 'A', difficulty: 980, worldId: 'bengkel' },
};

function gridFrom(id: string): GridChallenge {
  const level = LEVELS.find((l) => l.id === id) as Level | undefined;
  const meta = GRID_META[id];
  if (!level || !meta) throw new Error(`unknown grid level ${id}`);
  return {
    kind: 'grid',
    id,
    worldId: meta.worldId,
    title: level.title,
    curriculumPhase: meta.phase,
    skill: meta.skill,
    difficulty: meta.difficulty,
    intro: level.intro,
    hint: level.hint,
    isBoss: meta.boss,
    level,
  };
}

// ---------- Pattern (Hutan Irama) ----------
const tileCircleRed = shapeTile(0, 0);
const tileSquareBlue = shapeTile(1, 1);
const tileTriangleGreen = shapeTile(2, 2);

const PATTERN_CURATED: PatternChallenge[] = [
  {
    kind: 'pattern',
    id: 'p-1',
    worldId: 'pola',
    title: 'Jembatan Warna',
    curriculumPhase: 'F',
    skill: 'pattern',
    difficulty: 780,
    intro: 'Jembatannya bolong! Pilih ubin yang pas supaya pola tidak putus.',
    hint: 'Ubinnya bergantian: bulat merah, kotak biru. Apa berikutnya?',
    sequence: [
      tileCircleRed,
      tileSquareBlue,
      tileCircleRed,
      tileSquareBlue,
      tileCircleRed,
      null,
    ],
    choices: [tileTriangleGreen, tileCircleRed, tileSquareBlue],
    answers: [tileSquareBlue.id],
  },
  {
    kind: 'pattern',
    id: 'p-2',
    worldId: 'pola',
    title: 'Lompat Dua',
    curriculumPhase: 'A',
    skill: 'pattern',
    difficulty: 980,
    intro: 'Angkanya melompat sama jauh. Isi angka yang hilang!',
    hint: 'Setiap ubin naik 2. Setelah 6 datang angka berapa?',
    sequence: [numTile(2), numTile(4), numTile(6), null, numTile(10)],
    choices: [numTile(7), numTile(8), numTile(9), numTile(12)],
    answers: ['n8'],
  },
  {
    kind: 'pattern',
    id: 'p-3',
    worldId: 'pola',
    title: 'Pola Tumbuh',
    curriculumPhase: 'B',
    skill: 'pattern',
    difficulty: 1180,
    intro: 'Selisih angkanya makin besar. Temukan angka berikutnya!',
    hint: 'Selisihnya: +1, +2, +3, lalu +4. 7 ditambah 4 jadi berapa?',
    sequence: [numTile(1), numTile(2), numTile(4), numTile(7), null],
    choices: [numTile(10), numTile(11), numTile(12), numTile(14)],
    answers: ['n11'],
  },
];

// ---------- Balance (Timbangan Awan) ----------
function balance(
  partial: Pick<
    BalanceChallenge,
    'id' | 'title' | 'curriculumPhase' | 'difficulty' | 'intro' | 'hint' | 'mode' | 'leftTokens' | 'rightTokens' | 'targetAnswer'
  > & { values: number[]; emoji?: string; isBoss?: boolean },
): BalanceChallenge {
  const { values, emoji, ...rest } = partial;
  return {
    ...rest,
    kind: 'balance',
    worldId: 'matematika',
    skill: 'math-balance',
    maxSlots: 1,
    choices: values.map((v) => ({ id: `c${v}`, label: String(v), emoji, value: v })),
  };
}

const BALANCE_CURATED: BalanceChallenge[] = [
  balance({
    id: 'b-1',
    title: 'Timbangan Apel',
    curriculumPhase: 'F',
    difficulty: 760,
    mode: 'add-weights',
    leftTokens: [{ kind: 'objects', emoji: '🍎', count: 3 }],
    rightTokens: [{ kind: 'objects', emoji: '🍎', count: 1 }],
    targetAnswer: 2,
    values: [1, 2, 3, 4],
    emoji: '🍎',
    intro: 'Timbangan miring! Tambahkan apel di kanan sampai seimbang.',
    hint: 'Kiri ada 3 apel, kanan ada 1. Kurang berapa apel di kanan?',
  }),
  balance({
    id: 'b-2',
    title: 'Timbangan Bintang',
    curriculumPhase: 'F',
    difficulty: 800,
    mode: 'add-weights',
    leftTokens: [{ kind: 'objects', emoji: '⭐', count: 5 }],
    rightTokens: [{ kind: 'objects', emoji: '⭐', count: 2 }],
    targetAnswer: 3,
    values: [2, 3, 4, 5],
    emoji: '⭐',
    intro: 'Kiri ada 5 bintang. Tambahkan bintang di kanan agar sama berat.',
    hint: '2 bintang dan berapa bintang lagi supaya jadi 5?',
  }),
  balance({
    id: 'b-3',
    title: 'Angka Seimbang',
    curriculumPhase: 'A',
    difficulty: 960,
    mode: 'add-weights',
    leftTokens: [
      { kind: 'number', value: 4 },
      { kind: 'number', value: 5 },
    ],
    rightTokens: [{ kind: 'number', value: 3 }],
    targetAnswer: 6,
    values: [5, 6, 7, 9],
    intro: 'Kiri 4 dan 5. Kanan sudah 3. Pilih angka agar timbangan seimbang!',
    hint: '4 + 5 = 9. Lalu 3 ditambah berapa jadi 9?',
  }),
  balance({
    id: 'b-4',
    title: 'Dua Sisi',
    curriculumPhase: 'A',
    difficulty: 1020,
    mode: 'add-weights',
    leftTokens: [
      { kind: 'number', value: 7 },
      { kind: 'number', value: 6 },
    ],
    rightTokens: [{ kind: 'number', value: 8 }],
    targetAnswer: 5,
    values: [4, 5, 6, 7],
    intro: 'Samakan kedua sisi. Berapa yang harus ditambah di kanan?',
    hint: '7 + 6 = 13. Lalu 8 ditambah berapa jadi 13?',
  }),
  balance({
    id: 'b-5',
    title: 'Paket Kelompok',
    curriculumPhase: 'B',
    difficulty: 1140,
    mode: 'add-weights',
    leftTokens: [{ kind: 'group', times: 3, each: 4, emoji: '📦' }],
    rightTokens: [{ kind: 'number', value: 5 }],
    targetAnswer: 7,
    values: [6, 7, 8, 9],
    intro: '3 paket, isi tiap paket 4. Seimbangkan dengan kanan!',
    hint: '3 × 4 = 12. Lalu 5 ditambah berapa jadi 12?',
  }),
  balance({
    id: 'b-6',
    title: 'Kotak Misteri',
    curriculumPhase: 'C',
    difficulty: 1300,
    mode: 'solve-mystery',
    leftTokens: [
      { kind: 'mystery', coeff: 1, hiddenValue: 7 },
      { kind: 'number', value: 4 },
    ],
    rightTokens: [{ kind: 'number', value: 11 }],
    targetAnswer: 7,
    values: [5, 6, 7, 8],
    emoji: '📦',
    isBoss: true,
    intro: 'Ada angka rahasia di dalam kotak 📦! Cari yang membuat timbangan seimbang.',
    hint: '📦 + 4 = 11. Berapa isi kotak?',
  }),
];

// ---------- Logic (Gerbang Saring & Menara Detektif) ----------
const CARD_BG = '#fff8e1';

function sortItems(
  specs: { emoji: string; label: string; bin: 'left' | 'right'; num?: number }[],
): LogicSortChallenge['items'] {
  return specs.map((s, i) => ({
    id: `i${i}`,
    emoji: s.emoji,
    label: s.label,
    colorBg: CARD_BG,
    numberVal: s.num,
    targetBin: s.bin,
  }));
}

const LOGIC_SORT_CURATED: LogicSortChallenge[] = [
  {
    kind: 'logic',
    subMode: 'sort',
    id: 'l-1',
    worldId: 'logika',
    title: 'Sortir Bintang',
    curriculumPhase: 'F',
    skill: 'logic',
    difficulty: 780,
    intro: 'Bintang masuk ke kiri, hati masuk ke kanan. Warna tidak penting!',
    hint: 'Lihat bentuknya: bintang atau hati?',
    ruleBadge: '⭐',
    ruleText: 'Bintang ke kiri. Hati ke kanan.',
    leftBinLabel: 'Bintang',
    leftBinIcon: '⭐',
    rightBinLabel: 'Hati',
    rightBinIcon: '❤️',
    items: sortItems([
      { emoji: '⭐', label: 'Bintang kuning', bin: 'left' },
      { emoji: '❤️', label: 'Hati merah', bin: 'right' },
      { emoji: '🌟', label: 'Bintang bersinar', bin: 'left' },
      { emoji: '💙', label: 'Hati biru', bin: 'right' },
    ]),
  },
  {
    kind: 'logic',
    subMode: 'sort',
    id: 'l-2',
    worldId: 'logika',
    title: 'Lebih dari Lima',
    curriculumPhase: 'A',
    skill: 'logic',
    difficulty: 960,
    intro: 'Angka yang lebih dari 5 masuk ke kiri. Selain itu ke kanan.',
    hint: 'Bandingkan dengan 5. Apakah angkanya lebih besar dari 5?',
    ruleBadge: '🔢',
    ruleText: 'Lebih dari 5 ke kiri. 5 atau kurang ke kanan.',
    leftBinLabel: 'Lebih dari 5',
    leftBinIcon: '⬆️',
    rightBinLabel: '5 atau kurang',
    rightBinIcon: '⬇️',
    items: sortItems([
      { emoji: '3', label: '3', bin: 'right', num: 3 },
      { emoji: '8', label: '8', bin: 'left', num: 8 },
      { emoji: '6', label: '6', bin: 'left', num: 6 },
      { emoji: '2', label: '2', bin: 'right', num: 2 },
      { emoji: '9', label: '9', bin: 'left', num: 9 },
    ]),
  },
  {
    kind: 'logic',
    subMode: 'sort',
    id: 'l-3',
    worldId: 'logika',
    title: 'Gerbang DAN',
    curriculumPhase: 'B',
    skill: 'logic',
    difficulty: 1150,
    intro: 'Dua syarat sekaligus! Hanya yang bulat dan merah boleh lewat ke kiri.',
    hint: 'Cek dua hal: bulat? merah? Keduanya harus ya.',
    ruleBadge: '🔴',
    ruleText: 'BULAT dan MERAH ke kiri. Sisanya ke kanan.',
    leftBinLabel: 'Bulat DAN merah',
    leftBinIcon: '✅',
    rightBinLabel: 'Bukan itu',
    rightBinIcon: '❌',
    items: sortItems([
      { emoji: '🔴', label: 'Bulat merah', bin: 'left' },
      { emoji: '🟥', label: 'Kotak merah', bin: 'right' },
      { emoji: '🔵', label: 'Bulat biru', bin: 'right' },
      { emoji: '🔴', label: 'Bulat merah', bin: 'left' },
      { emoji: '🟦', label: 'Kotak biru', bin: 'right' },
    ]),
  },
];

const HAT_TEXT: Record<string, string> = { '🎩': 'topi tinggi', '👒': 'topi jerami', '🧢': 'topi kasket' };
const ITEM_TEXT: Record<string, string> = { '🎈': 'balon', '🍎': 'apel', '⚽': 'bola' };

function cand(id: string, emoji: string, label: string, hat: string, item: string): DeduceCandidate {
  return { id, emoji, label, badge: `${hat} ${item}`, attrs: { hat, item, animal: emoji } };
}

function clueFor(rule: DeduceRule, candidates: DeduceCandidate[]): { icon: string; text: string } {
  if (rule.attr === 'animal') {
    const name = candidates.find((c) => c.emoji === rule.value)?.label ?? '';
    return { icon: `🚫${rule.value}`, text: `Dia bukan ${name}.` };
  }
  const name = rule.attr === 'hat' ? HAT_TEXT[rule.value] : ITEM_TEXT[rule.value];
  const verb = rule.attr === 'hat' ? 'memakai' : 'membawa';
  return rule.negate
    ? { icon: `🚫${rule.value}`, text: `Dia tidak ${verb} ${name}.` }
    : { icon: rule.value, text: `Dia ${verb} ${name}.` };
}

function deduce(
  p: Pick<LogicDeduceChallenge, 'id' | 'worldId' | 'title' | 'curriculumPhase' | 'difficulty' | 'answerId'> & {
    candidates: DeduceCandidate[];
    rules: DeduceRule[];
    isBoss?: boolean;
  },
): LogicDeduceChallenge {
  return {
    ...p,
    kind: 'logic',
    subMode: 'deduce',
    skill: 'logic',
    question: 'Siapa yang sedang dicari detektif?',
    clues: p.rules.map((r) => clueFor(r, p.candidates)),
    intro: 'Detektif butuh bantuanmu! Baca petunjuk, lalu tebak siapa dia.',
    hint: 'Coret kartu yang tidak cocok dengan petunjuk, satu per satu.',
  };
}

const DEDUCE_CURATED: LogicDeduceChallenge[] = [
  deduce({
    id: 'l-4',
    worldId: 'logika',
    title: 'Detektif Topi',
    curriculumPhase: 'B',
    difficulty: 1240,
    answerId: 'k',
    candidates: [
      cand('c', '🐱', 'Kucing', '🎩', '🎈'),
      cand('a', '🐶', 'Anjing', '👒', '🎈'),
      cand('k', '🐰', 'Kelinci', '🎩', '🍎'),
      cand('p', '🐼', 'Panda', '🧢', '⚽'),
    ],
    rules: [
      { attr: 'hat', value: '🎩', negate: false },
      { attr: 'item', value: '🎈', negate: true },
      { attr: 'animal', value: '🐱', negate: true },
    ],
  }),
  deduce({
    id: 'd-1',
    worldId: 'bengkel',
    title: 'Siapa Pembawa Apel?',
    curriculumPhase: 'B',
    difficulty: 1200,
    answerId: 'k',
    candidates: [
      cand('r', '🦊', 'Rubah', '👒', '🍎'),
      cand('k', '🐸', 'Katak', '🧢', '🍎'),
      cand('p', '🐼', 'Panda', '🎩', '⚽'),
      cand('a', '🐶', 'Anjing', '👒', '⚽'),
    ],
    rules: [
      { attr: 'item', value: '🍎', negate: false },
      { attr: 'hat', value: '👒', negate: true },
    ],
  }),
  deduce({
    id: 'd-2',
    worldId: 'bengkel',
    title: 'Detektif Hebat',
    curriculumPhase: 'C',
    difficulty: 1340,
    answerId: 'k',
    isBoss: true,
    candidates: [
      cand('c', '🐱', 'Kucing', '🎩', '🍎'),
      cand('r', '🐰', 'Kelinci', '🎩', '⚽'),
      cand('k', '🐸', 'Katak', '👒', '⚽'),
      cand('p', '🐼', 'Panda', '👒', '🎈'),
    ],
    rules: [
      { attr: 'item', value: '🍎', negate: true },
      { attr: 'hat', value: '🎩', negate: true },
      { attr: 'item', value: '🎈', negate: true },
    ],
  }),
];

const byId = <T extends { id: string }>(xs: T[], id: string): T => {
  const x = xs.find((v) => v.id === id);
  if (!x) throw new Error(`missing ${id}`);
  return x;
};

const bossOf = <T extends Challenge>(c: T): T => ({ ...c, isBoss: true });

// ---------- Worlds ----------
const RAW_WORLDS: WorldDef[] = [
  {
    id: 'urutan',
    title: 'Lembah Langkah',
    subtitle: 'Urutan & Algoritma',
    icon: '🧭',
    themeClass: 'world-urutan',
    domain: 'ct',
    primarySkill: 'sequencing',
    adaptiveSkill: 'sequencing',
    storyIntro: 'Robot kecil tersesat di lembah. Bantu ia melangkah satu per satu!',
    challenges: ['t1-1', 't1-2', 't1-3', 't1-4', 't1-5'].map(gridFrom),
  },
  {
    id: 'pola',
    title: 'Hutan Irama',
    subtitle: 'Pola & Perulangan',
    icon: '🎵',
    themeClass: 'world-pola',
    domain: 'pattern',
    primarySkill: 'pattern',
    adaptiveSkill: 'pattern',
    storyIntro: 'Hutan ini penuh irama. Ikuti polanya supaya jembatan tersambung!',
    challenges: [...PATTERN_CURATED, ...['t2-1', 't2-2', 't2-3', 't2-4'].map(gridFrom)],
  },
  {
    id: 'matematika',
    title: 'Timbangan Awan',
    subtitle: 'Matematika & Keseimbangan',
    icon: '⚖️',
    themeClass: 'world-matematika',
    domain: 'math',
    primarySkill: 'math-balance',
    adaptiveSkill: 'math-balance',
    storyIntro: 'Di atas awan ada timbangan ajaib. Buat kedua sisinya seimbang!',
    challenges: BALANCE_CURATED,
  },
  {
    id: 'logika',
    title: 'Gerbang Saring',
    subtitle: 'Logika & Kondisi',
    icon: '🔮',
    themeClass: 'world-logika',
    domain: 'logic',
    primarySkill: 'logic',
    adaptiveSkill: 'logic',
    storyIntro: 'Penjaga gerbang hanya membuka untuk yang paham aturan. Ayo saring!',
    challenges: [...LOGIC_SORT_CURATED, byId(DEDUCE_CURATED, 'l-4'), ...['t4-1', 't4-2', 't4-3'].map(gridFrom)],
  },
  {
    id: 'rakit',
    title: 'Pulau Rakit',
    subtitle: 'Memecah Masalah',
    icon: '🧩',
    themeClass: 'world-rakit',
    domain: 'ct',
    primarySkill: 'functions',
    adaptiveSkill: 'sequencing',
    storyIntro: 'Bangun rakit dari potongan kecil. Bungkus langkahmu jadi Paket!',
    challenges: ['t3-1', 't3-2', 't3-3'].map(gridFrom),
  },
  {
    id: 'bengkel',
    title: 'Menara Detektif',
    subtitle: 'Cari & Perbaiki Kesalahan',
    icon: '🔍',
    themeClass: 'world-bengkel',
    domain: 'logic',
    primarySkill: 'debugging',
    adaptiveSkill: 'logic',
    storyIntro: 'Ada yang salah di menara! Jadilah detektif dan temukan kesalahannya.',
    challenges: [...['t5-1', 't5-2', 't5-3'].map(gridFrom), byId(DEDUCE_CURATED, 'd-1'), byId(DEDUCE_CURATED, 'd-2')],
  },
];

export const WORLDS: WorldDef[] = RAW_WORLDS.map((w) => ({
  ...w,
  // The last challenge of every world is its boss.
  challenges: w.challenges.map((c, i, arr) => (i === arr.length - 1 ? bossOf(c) : c)),
}));

export const ALL_CHALLENGES: Challenge[] = WORLDS.flatMap((w) => w.challenges);

export function findChallengeById(id: string): Challenge | undefined {
  return ALL_CHALLENGES.find((c) => c.id === id) ?? PLACEMENT_CHALLENGES.find((c) => c.id === id);
}

export function worldOf(c: Challenge): WorldDef | undefined {
  return WORLDS.find((w) => w.challenges.some((x) => x.id === c.id));
}

// ---------- Placement ("Tes Cepat") ----------
export const PLACEMENT_CHALLENGES: Challenge[] = [
  {
    kind: 'pattern',
    id: 'pl-1',
    worldId: 'pola',
    title: 'Tes Pola',
    curriculumPhase: 'A',
    skill: 'pattern',
    difficulty: 1000,
    intro: 'Tes cepat! Lengkapi angka yang hilang.',
    hint: 'Setiap ubin naik 3.',
    sequence: [numTile(3), numTile(6), numTile(9), null, numTile(15)],
    choices: [numTile(11), numTile(12), numTile(13), numTile(14)],
    answers: ['n12'],
  },
  balance({
    id: 'pl-2',
    title: 'Tes Timbangan',
    curriculumPhase: 'B',
    difficulty: 1180,
    mode: 'add-weights',
    leftTokens: [{ kind: 'group', times: 4, each: 3, emoji: '📦' }],
    rightTokens: [{ kind: 'number', value: 5 }],
    targetAnswer: 7,
    values: [6, 7, 8, 9],
    intro: 'Tes cepat! Seimbangkan timbangannya.',
    hint: '4 × 3 = 12. Lalu 5 ditambah berapa jadi 12?',
  }),
  deduce({
    id: 'pl-3',
    worldId: 'logika',
    title: 'Tes Detektif',
    curriculumPhase: 'C',
    difficulty: 1340,
    answerId: 'k',
    candidates: [
      cand('c', '🐱', 'Kucing', '🎩', '🍎'),
      cand('r', '🐰', 'Kelinci', '🎩', '⚽'),
      cand('k', '🐸', 'Katak', '👒', '⚽'),
      cand('p', '🐼', 'Panda', '👒', '🎈'),
    ],
    rules: [
      { attr: 'item', value: '🍎', negate: true },
      { attr: 'hat', value: '🎩', negate: true },
      { attr: 'item', value: '🎈', negate: true },
    ],
  }),
];

// ---------- Badges & accessories ----------
export interface BadgeDef {
  id: string;
  icon: string;
  title: string;
  desc: string;
}

export const BADGES: BadgeDef[] = [
  { id: 'first-win', icon: '🌟', title: 'Langkah Pertama', desc: 'Menyelesaikan tantangan pertama' },
  { id: 'streak-3', icon: '🔥', title: 'Beruntun', desc: 'Berhasil 3 kali berturut-turut' },
  { id: 'ct-explorer', icon: '🧭', title: 'Penjelajah Algoritma', desc: 'Menyelesaikan tantangan robot' },
  { id: 'pattern-explorer', icon: '🎵', title: 'Penjelajah Pola', desc: 'Menyelesaikan tantangan pola' },
  { id: 'math-explorer', icon: '⚖️', title: 'Penjelajah Timbangan', desc: 'Menyelesaikan tantangan timbangan' },
  { id: 'logic-explorer', icon: '🔮', title: 'Penjelajah Logika', desc: 'Menyelesaikan tantangan logika' },
  { id: 'all-pillars', icon: '🏆', title: 'Empat Pilar', desc: 'Mencoba semua jenis tantangan' },
  { id: 'master-10', icon: '🚀', title: 'Jagoan 10', desc: 'Menyelesaikan 10 tantangan' },
];

export interface AccessoryDef {
  id: string;
  icon: string;
  title: string;
  /** Total stars needed to unlock. */
  stars: number;
}

export const ACCESSORIES: AccessoryDef[] = [
  { id: 'none', icon: '🚫', title: 'Tanpa', stars: 0 },
  { id: 'hat', icon: '🎩', title: 'Topi', stars: 3 },
  { id: 'glasses', icon: '👓', title: 'Kacamata', stars: 9 },
  { id: 'crown', icon: '👑', title: 'Mahkota', stars: 18 },
  { id: 'rocket', icon: '🚀', title: 'Roket', stars: 30 },
];
