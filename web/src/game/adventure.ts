// Adventure catalogue (Structured Learning Trajectory):
// 3 Chapters x 9 Pure 1-Mechanic Worlds (55 curated challenges).
// Every world enforces:
//   1. Strictly ONE core game mechanic (reduces extraneous cognitive load).
//   2. Strictly monotonic phase (F -> A -> B -> C) & difficulty rating.
//   3. Kishōtenketsu 4-stage progression (Ki -> Sho -> Ten -> Ketsu Boss).
//   4. Explicit measurable learning objective per level & mastery rubric per world/phase.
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
  KishoStage,
  LogicDeduceChallenge,
  LogicSortChallenge,
  MathDataChallenge,
  MechanicKey,
  PatternChallenge,
  PillarTag,
  SkillTag,
} from './types.ts';

export type ChapterId = 1 | 2 | 3;

export interface ChapterDef {
  id: ChapterId;
  icon: string;
  title: string;
  subtitle: string;
}

export const CHAPTERS: ChapterDef[] = [
  {
    id: 1,
    icon: '🌱',
    title: 'Bagian 1: Fondasi Berpikir',
    subtitle: 'Mulai dari sini — Pola, Algoritma Robot Dasar & Keseimbangan Bilangan (TK – SD 2)',
  },
  {
    id: 2,
    icon: '🛠️',
    title: 'Bagian 2: Matematika & Data Terapan',
    subtitle: 'Pecahan Visual, Pengukuran Gelas Ukur & Analisis Grafik Data (TK – SD 6)',
  },
  {
    id: 3,
    icon: '🚀',
    title: 'Bagian 3: Logika & Algoritma Lanjut',
    subtitle: 'Sortir Logika, Fungsi & Percabangan Kode, serta Deduksi Detektif (SD 1 – 6)',
  },
];

export interface WorldDef {
  id: string;
  stageOrder: number;
  chapter: ChapterId;
  title: string;
  subtitle: string;
  mechanicLabel: string;
  mechanic: MechanicKey;
  icon: string;
  themeClass: string;
  domain: DomainId;
  pillarTags: PillarTag[];
  primarySkill: SkillTag;
  adaptiveSkill: SkillTag;
  /** World recommended to complete first (transparent learning trajectory). */
  prerequisiteWorldId?: string;
  storyIntro: string;
  challenges: Challenge[];
}

export interface MasterySummary {
  solvedCount: number;
  totalCount: number;
  earnedStars: number;
  maxStars: number;
  bossCleared: boolean;
  percent: number;
  status: 'belum' | 'berlatih' | 'tuntas' | 'dikuasai';
  statusLabel: string;
}

export function worldMastery(w: WorldDef, progress: Record<string, number>): MasterySummary {
  const totalCount = w.challenges.length;
  const maxStars = totalCount * 3;
  let solvedCount = 0;
  let earnedStars = 0;
  for (const c of w.challenges) {
    const s = progress[c.id] ?? 0;
    if (s > 0) solvedCount += 1;
    earnedStars += s;
  }
  const boss = w.challenges[w.challenges.length - 1];
  const bossCleared = (progress[boss.id] ?? 0) > 0;
  const percent = maxStars > 0 ? Math.round((earnedStars / maxStars) * 100) : 0;

  let status: MasterySummary['status'] = 'belum';
  let statusLabel = 'Belum Mulai';
  if (solvedCount === totalCount && percent >= 85 && bossCleared) {
    status = 'dikuasai';
    statusLabel = 'Dikuasai ★★★';
  } else if (solvedCount >= Math.ceil(totalCount * 0.7) && bossCleared) {
    status = 'tuntas';
    statusLabel = 'Tuntas ✓';
  } else if (solvedCount > 0) {
    status = 'berlatih';
    statusLabel = 'Sedang Berlatih';
  }

  return { solvedCount, totalCount, earnedStars, maxStars, bossCleared, percent, status, statusLabel };
}

export function phaseMastery(
  phase: CurriculumPhase,
  progress: Record<string, number>,
): { solved: number; total: number; percent: number } {
  const items = ALL_CHALLENGES.filter((c) => c.curriculumPhase === phase);
  const solved = items.filter((c) => (progress[c.id] ?? 0) > 0).length;
  const percent = items.length > 0 ? Math.round((solved / items.length) * 100) : 0;
  return { solved, total: items.length, percent };
}

// ---------- Grid levels (split cleanly into Tahap 2 Basic Robot & Tahap 8 Advanced Code) ----------
interface GridMeta {
  skill: SkillTag;
  phase: CurriculumPhase;
  difficulty: number;
  worldId: string;
  pillarTags: PillarTag[];
  objective: string;
  kStage: KishoStage;
  boss?: boolean;
}

const GRID_META: Record<string, GridMeta> = {
  // Tahap 2: Lembah Robot (Urutan -> Debug Awal -> Loop -> Optimasi) — strictly monotonic F -> A -> B
  't1-1': {
    skill: 'sequencing',
    phase: 'F',
    difficulty: 760,
    worldId: 'urutan',
    pillarTags: ['CT', 'M'],
    objective: 'Menyusun 3 langkah gerak lurus berurutan',
    kStage: 'ki',
  },
  't1-2': {
    skill: 'sequencing',
    phase: 'F',
    difficulty: 780,
    worldId: 'urutan',
    pillarTags: ['CT', 'M'],
    objective: 'Menghitung langkah lurus ke arah atas',
    kStage: 'ki',
  },
  't1-3': {
    skill: 'sequencing',
    phase: 'F',
    difficulty: 840,
    worldId: 'urutan',
    pillarTags: ['CT', 'PS'],
    objective: 'Menggabungkan gerak lurus dan belok kanan',
    kStage: 'sho',
  },
  't5-1': {
    skill: 'debugging',
    phase: 'F',
    difficulty: 860,
    worldId: 'urutan',
    pillarTags: ['CT', 'PS'],
    objective: 'Menemukan dan menghapus 1 blok salah arah (debug awal)',
    kStage: 'sho',
  },
  't5-2': {
    skill: 'debugging',
    phase: 'F',
    difficulty: 900,
    worldId: 'urutan',
    pillarTags: ['CT', 'PS'],
    objective: 'Melengkapi 1 blok yang kurang pada program rusak',
    kStage: 'sho',
  },
  't1-4': {
    skill: 'sequencing',
    phase: 'A',
    difficulty: 940,
    worldId: 'urutan',
    pillarTags: ['CT', 'M', 'PS'],
    objective: 'Merencanakan rute berbelok untuk mengambil permata dan apel',
    kStage: 'sho',
  },
  't2-1': {
    skill: 'loops',
    phase: 'A',
    difficulty: 960,
    worldId: 'urutan',
    pillarTags: ['CT', 'M'],
    objective: 'Meringkas 4 langkah lurus dengan blok Ulangi (loop)',
    kStage: 'sho',
  },
  't2-2': {
    skill: 'loops',
    phase: 'A',
    difficulty: 980,
    worldId: 'urutan',
    pillarTags: ['CT', 'M'],
    objective: 'Menerapkan blok Ulangi pada arah vertikal',
    kStage: 'sho',
  },
  't5-3': {
    skill: 'debugging',
    phase: 'A',
    difficulty: 1000,
    worldId: 'urutan',
    pillarTags: ['CT', 'M', 'PS'],
    objective: 'Memperbaiki jumlah hitungan pada blok Ulangi',
    kStage: 'ten',
  },
  't2-3': {
    skill: 'loops',
    phase: 'A',
    difficulty: 1040,
    worldId: 'urutan',
    pillarTags: ['CT', 'M'],
    objective: 'Menggabungkan dua blok Ulangi dengan belokan',
    kStage: 'ten',
  },
  't2-4': {
    skill: 'loops',
    phase: 'A',
    difficulty: 1080,
    worldId: 'urutan',
    pillarTags: ['CT', 'M'],
    objective: 'Menyusun pola perulangan 3 langkah berbelok',
    kStage: 'ten',
  },
  't1-5': {
    skill: 'sequencing',
    phase: 'B',
    difficulty: 1140,
    worldId: 'urutan',
    pillarTags: ['CT', 'PS'],
    objective: 'Menemukan rute optimal melewati rintangan tembok dan permata',
    kStage: 'ketsu',
    boss: true,
  },

  // Tahap 9: Pulau Fungsi (Dekomposisi Paket A & Paket B) — strictly monotonic A -> B -> C
  't3-1': {
    skill: 'functions',
    phase: 'A',
    difficulty: 1020,
    worldId: 'fungsi',
    pillarTags: ['CT', 'PS'],
    objective: 'Membuat sub-rutin Paket A dan memanggilnya 2 kali',
    kStage: 'ki',
  },
  't3-2': {
    skill: 'functions',
    phase: 'A',
    difficulty: 1060,
    worldId: 'fungsi',
    pillarTags: ['CT', 'PS'],
    objective: 'Menggabungkan Paket A dengan aksi belok di program utama',
    kStage: 'sho',
  },
  't3-3': {
    skill: 'functions',
    phase: 'B',
    difficulty: 1160,
    worldId: 'fungsi',
    pillarTags: ['CT', 'PS'],
    objective: 'Menyusun pola berbelok modular di dalam Paket A',
    kStage: 'ten',
  },

  // Tahap 8: Pulau Percabangan (Jika & Jika / Selain Itu) — strictly monotonic F -> A -> B -> C
  't4-1': {
    skill: 'conditionals',
    phase: 'A',
    difficulty: 1000,
    worldId: 'percabangan',
    pillarTags: ['CT', 'L'],
    objective: 'Menggunakan kondisi Jika ada permata di dalam Ulangi',
    kStage: 'sho',
  },
  't4-2': {
    skill: 'conditionals',
    phase: 'A',
    difficulty: 1080,
    worldId: 'percabangan',
    pillarTags: ['CT', 'L'],
    objective: 'Menghindari tembok otomatis dengan kondisi Jika ada tembok',
    kStage: 'sho',
  },
  't4-3': {
    skill: 'conditionals',
    phase: 'B',
    difficulty: 1200,
    worldId: 'percabangan',
    pillarTags: ['CT', 'L', 'PS'],
    objective: 'Mengombinasikan dua syarat kondisi berbeda dalam satu program',
    kStage: 'ten',
  },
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
    objective: meta.objective,
    kStage: meta.kStage,
    pillarTags: meta.pillarTags,
    difficulty: meta.difficulty,
    intro: level.intro,
    hint: level.hint,
    isBoss: meta.boss,
    level,
  };
}

const EXTRA_GRID_LEVELS: Record<'t3-4' | 't4-0' | 't4-4', GridChallenge> = {
  't3-4': {
    kind: 'grid',
    id: 't3-4',
    worldId: 'fungsi',
    title: 'Paket A & B',
    curriculumPhase: 'C',
    skill: 'functions',
    objective: 'Merancang 2 sub-rutin berbeda (Paket A & Paket B) secara modular',
    kStage: 'ketsu',
    pillarTags: ['CT', 'PS'],
    difficulty: 1300,
    isBoss: true,
    intro: 'Tantangan Boss Fungsi! Gunakan Paket A (2× Maju) dan Paket B (Belok Kanan, 2× Maju).',
    hint: 'Isi Paket A: 2× Maju. Isi Paket B: Belok Kanan, 2× Maju. Utama: Paket A, Paket B, Paket B.',
    level: {
      id: 't3-4',
      topicId: 'rakit',
      title: 'Paket A & B',
      phase: 'SD2',
      width: 5,
      height: 5,
      start: { x: 1, y: 1, dir: 1 },
      goal: { x: 1, y: 3 },
      walls: [{ x: 2, y: 2 }],
      gems: [{ x: 3, y: 1 }, { x: 3, y: 3 }],
      palette: ['forward', 'right', 'callA', 'callB'],
      functions: ['A', 'B'],
      optimal: 8,
      intro: 'Tantangan Boss Fungsi! Gunakan Paket A (2× Maju) dan Paket B (Belok Kanan, 2× Maju).',
      hint: 'Isi Paket A: 2× Maju. Isi Paket B: Belok Kanan, 2× Maju. Utama: Paket A, Paket B, Paket B.',
    },
  },
  't4-0': {
    kind: 'grid',
    id: 't4-0',
    worldId: 'percabangan',
    title: 'Cek Permata',
    curriculumPhase: 'F',
    skill: 'conditionals',
    objective: 'Mengenal sebab-akibat sederhana: Jika di depan ada permata, maka maju',
    kStage: 'ki',
    pillarTags: ['CT', 'L'],
    difficulty: 880,
    intro: 'Kenalan dengan blok Jika! Jika di depan ada permata, robot maju mengambilnya.',
    hint: 'Tambahkan blok Jika (ada permata), isi dengan Maju, lalu tambahkan Maju satu kali lagi.',
    level: {
      id: 't4-0',
      topicId: 'saring',
      title: 'Cek Permata',
      phase: 'TK',
      width: 5,
      height: 5,
      start: { x: 1, y: 2, dir: 1 },
      goal: { x: 3, y: 2 },
      walls: [],
      gems: [{ x: 2, y: 2 }],
      palette: ['forward', 'if'],
      conditions: ['ahead-gem'],
      optimal: 3,
      intro: 'Kenalan dengan blok Jika! Jika di depan ada permata, robot maju mengambilnya.',
      hint: 'Tambahkan blok Jika (ada permata), isi dengan Maju, lalu tambahkan Maju satu kali lagi.',
    },
  },
  't4-4': {
    kind: 'grid',
    id: 't4-4',
    worldId: 'percabangan',
    title: 'Jika / Selain Itu',
    curriculumPhase: 'C',
    skill: 'conditionals',
    objective: 'Menggunakan percabangan Jika–Selain Itu di dalam perulangan',
    kStage: 'ketsu',
    pillarTags: ['CT', 'L', 'PS'],
    difficulty: 1340,
    isBoss: true,
    intro: 'Tantangan Boss Percabangan! Pakai Jika / Selain Itu di dalam Ulangi: jika ada tembok belok kanan, selain itu maju.',
    hint: 'Ulangi 6 kali: Jika ada tembok → Belok Kanan, Selain itu → Maju.',
    level: {
      id: 't4-4',
      topicId: 'saring',
      title: 'Jika / Selain Itu',
      phase: 'SD2',
      width: 5,
      height: 5,
      start: { x: 0, y: 0, dir: 1 },
      goal: { x: 3, y: 2 },
      walls: [{ x: 4, y: 0 }],
      gems: [{ x: 2, y: 0 }, { x: 3, y: 1 }],
      palette: ['forward', 'right', 'repeat', 'ifelse'],
      conditions: ['ahead-wall'],
      optimal: 4,
      intro: 'Tantangan Boss Percabangan! Pakai Jika / Selain Itu di dalam Ulangi: jika ada tembok belok kanan, selain itu maju.',
      hint: 'Ulangi 6 kali: Jika ada tembok → Belok Kanan, Selain itu → Maju.',
    },
  },
};

// ---------- Tahap 1: Hutan Pola (100% Pattern Bridge: F -> F -> A -> B -> C Boss) ----------
const tileCircleRed = shapeTile(0, 0);
const tileSquareBlue = shapeTile(1, 1);
const tileTriangleGreen = shapeTile(2, 2);
const tileStarYellow = shapeTile(3, 3);

const PATTERN_CURATED: PatternChallenge[] = [
  {
    kind: 'pattern',
    id: 'p-1',
    worldId: 'pola',
    title: 'Pola Bergantian',
    curriculumPhase: 'F',
    skill: 'pattern',
    objective: 'Mengenali dan melengkapi pola berulang 2 elemen (AB-AB)',
    kStage: 'ki',
    pillarTags: ['CT', 'M'],
    difficulty: 760,
    intro: 'Jembatannya bolong! Pilih ubin yang pas supaya pola tidak putus.',
    hint: 'Ubinnya bergantian: bulat merah, kotak biru. Apa berikutnya?',
    sequence: [tileCircleRed, tileSquareBlue, tileCircleRed, tileSquareBlue, tileCircleRed, null],
    choices: [tileTriangleGreen, tileCircleRed, tileSquareBlue],
    answers: [tileSquareBlue.id],
  },
  {
    kind: 'pattern',
    id: 'p-1b',
    worldId: 'pola',
    title: 'Pola Tiga Warna',
    curriculumPhase: 'F',
    skill: 'pattern',
    objective: 'Melengkapi pola berulang 3 elemen (ABC-ABC)',
    kStage: 'sho',
    pillarTags: ['CT', 'M'],
    difficulty: 840,
    intro: 'Sekarang ada tiga bentuk yang berulang! Temukan ubin berikutnya.',
    hint: 'Ulangannya: merah, biru, hijau. Setelah biru datang apa?',
    sequence: [tileCircleRed, tileSquareBlue, tileTriangleGreen, tileCircleRed, tileSquareBlue, null],
    choices: [tileCircleRed, tileSquareBlue, tileTriangleGreen, tileStarYellow],
    answers: [tileTriangleGreen.id],
  },
  {
    kind: 'pattern',
    id: 'p-2',
    worldId: 'pola',
    title: 'Lompat Dua',
    curriculumPhase: 'A',
    skill: 'pattern',
    objective: 'Menentukan bilangan hilang pada pola loncat tetap (+2)',
    kStage: 'sho',
    pillarTags: ['M', 'CT'],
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
    objective: 'Mengidentifikasi pola bilangan dengan selisih bertambah (+1, +2, +3, +4)',
    kStage: 'ten',
    pillarTags: ['M', 'CT', 'PS'],
    difficulty: 1180,
    intro: 'Selisih angkanya makin besar. Temukan angka berikutnya!',
    hint: 'Selisihnya: +1, +2, +3, lalu +4. 7 ditambah 4 jadi berapa?',
    sequence: [numTile(1), numTile(2), numTile(4), numTile(7), null],
    choices: [numTile(10), numTile(11), numTile(12), numTile(14)],
    answers: ['n11'],
  },
  {
    kind: 'pattern',
    id: 'p-4',
    worldId: 'pola',
    title: 'Jembatan Dua Celah',
    curriculumPhase: 'C',
    skill: 'pattern',
    objective: 'Menemukan aturan pola ganda (×2) untuk melengkapi dua celah sekaligus',
    kStage: 'ketsu',
    pillarTags: ['M', 'CT', 'PS'],
    difficulty: 1320,
    isBoss: true,
    intro: 'Tantangan Boss Pola! Dua ubin hilang — setiap angka selalu dikali 2.',
    hint: 'Setelah 4 adalah 4 × 2 = 8. Setelah 16 adalah 16 × 2 = 32.',
    sequence: [numTile(1), numTile(2), numTile(4), null, numTile(16), null],
    choices: [numTile(6), numTile(8), numTile(24), numTile(32)],
    answers: ['n8', 'n32'],
  },
];

// ---------- Tahap 3: Timbangan Awan (100% Balance Scale: F -> F -> A -> A -> B -> C Boss) ----------
function balance(
  partial: Pick<
    BalanceChallenge,
    'id' | 'title' | 'curriculumPhase' | 'difficulty' | 'intro' | 'hint' | 'mode' | 'leftTokens' | 'rightTokens' | 'targetAnswer' | 'objective' | 'kStage'
  > & { values: number[]; emoji?: string; isBoss?: boolean; pillarTags?: PillarTag[] },
): BalanceChallenge {
  const { values, emoji, pillarTags = ['M', 'PS'], ...rest } = partial;
  return {
    ...rest,
    kind: 'balance',
    worldId: 'matematika',
    skill: 'math-balance',
    pillarTags,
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
    objective: 'Menyamakan jumlah benda konkret sampai 5',
    kStage: 'ki',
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
    difficulty: 820,
    objective: 'Menentukan pelengkap bilangan konkret hingga 5',
    kStage: 'sho',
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
    objective: 'Memahami tanda sama dengan (=) pada penjumlahan sampai 10',
    kStage: 'sho',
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
    objective: 'Menyelesaikan kesetaraan penjumlahan sampai 20',
    kStage: 'sho',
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
    difficulty: 1160,
    objective: 'Menghubungkan perkalian berulang dengan kesetaraan timbangan',
    kStage: 'ten',
    mode: 'add-weights',
    leftTokens: [{ kind: 'group', times: 3, each: 4, emoji: '📦' }],
    rightTokens: [{ kind: 'number', value: 5 }],
    targetAnswer: 7,
    values: [6, 7, 8, 9],
    pillarTags: ['M', 'CT', 'PS'],
    intro: '3 paket, isi tiap paket 4. Seimbangkan dengan kanan!',
    hint: '3 × 4 = 12. Lalu 5 ditambah berapa jadi 12?',
  }),
  balance({
    id: 'b-6',
    title: 'Kotak Misteri',
    curriculumPhase: 'C',
    difficulty: 1320,
    objective: 'Menentukan nilai variabel tak diketahui (pra-aljabar: x + 4 = 11)',
    kStage: 'ketsu',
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
    intro: 'Tantangan Boss Timbangan! Cari angka rahasia di dalam kotak 📦.',
    hint: '📦 + 4 = 11. Berapa isi kotak?',
  }),
];

// ---------- Tahap 4: Taman Pecahan (100% Fraction: F -> A -> A -> B -> C Boss) ----------
const FRACTION_CURATED: MathDataChallenge[] = [
  {
    kind: 'mathdata',
    subMode: 'fraction',
    id: 'm-1',
    worldId: 'pecahan',
    title: 'Setengah Pizza',
    curriculumPhase: 'F',
    skill: 'math-fraction',
    objective: 'Memahami konsep berbagi sama rata setengah (1/2)',
    kStage: 'ki',
    pillarTags: ['M', 'PS'],
    difficulty: 780,
    totalParts: 2,
    targetParts: 1,
    promptLabel: 'Setengah (1/2)',
    unitEmoji: '🍕',
    visual: 'pizza',
    intro: 'Bagikan setengah pizza! Ketuk 1 dari 2 potongan, lalu tekan Cek Jawaban.',
    hint: 'Ketuk tepat 1 potongan pizza supaya jadi setengah (1/2).',
  },
  {
    kind: 'mathdata',
    subMode: 'fraction',
    id: 'm-1b',
    worldId: 'pecahan',
    title: 'Seperempat Kue',
    curriculumPhase: 'A',
    skill: 'math-fraction',
    objective: 'Mengenal pecahan satuan 1/4 dari empat bagian sama besar',
    kStage: 'sho',
    pillarTags: ['M'],
    difficulty: 940,
    totalParts: 4,
    targetParts: 1,
    promptLabel: '1/4',
    unitEmoji: '🍰',
    visual: 'pizza',
    intro: 'Kue dibagi 4 potong sama besar. Pilih tepat 1/4 bagian!',
    hint: 'Ketuk 1 potongan saja dari 4 potongan kue.',
  },
  {
    kind: 'mathdata',
    subMode: 'fraction',
    id: 'm-1c',
    worldId: 'pecahan',
    title: 'Tiga Perempat',
    curriculumPhase: 'A',
    skill: 'math-fraction',
    objective: 'Membentuk pecahan bukan satuan (3/4) dengan mengulang pecahan satuan',
    kStage: 'sho',
    pillarTags: ['M', 'PS'],
    difficulty: 1020,
    totalParts: 4,
    targetParts: 3,
    promptLabel: '3/4',
    unitEmoji: '🍫',
    visual: 'bar',
    intro: 'Cokelat punya 4 kotak. Warnai tepat 3/4 bagian cokelat!',
    hint: 'Ketuk 3 kotak dari 4 kotak cokelat.',
  },
  {
    kind: 'mathdata',
    subMode: 'fraction',
    id: 'm-3',
    worldId: 'pecahan',
    title: 'Pecahan Senilai 1/2',
    curriculumPhase: 'B',
    skill: 'math-fraction',
    objective: 'Menentukan pecahan senilai 1/2 pada pembagian 6 bagian (3/6)',
    kStage: 'ten',
    pillarTags: ['M', 'PS'],
    difficulty: 1180,
    totalParts: 6,
    targetParts: 3,
    promptLabel: '1/2 = ?/6',
    unitEmoji: '🟦',
    visual: 'bar',
    intro: 'Ada 6 kotak sama besar. Warnai bagian yang senilai dengan setengah (1/2)!',
    hint: 'Setengah dari 6 kotak adalah 3 kotak.',
  },
  {
    kind: 'mathdata',
    subMode: 'fraction',
    id: 'm-4',
    worldId: 'pecahan',
    title: 'Rasio 3/4 = ?/8',
    curriculumPhase: 'C',
    skill: 'math-fraction',
    objective: 'Menentukan pecahan senilai 3/4 pada pembagian 8 bagian (6/8)',
    kStage: 'ketsu',
    pillarTags: ['M', 'PS'],
    difficulty: 1340,
    isBoss: true,
    totalParts: 8,
    targetParts: 6,
    promptLabel: '3/4 = ?/8',
    unitEmoji: '🟦',
    visual: 'bar',
    intro: 'Tantangan Boss Pecahan! Ada 8 bagian — warnai yang senilai dengan 3/4.',
    hint: '3/4 sama dengan 6/8. Pilih tepat 6 dari 8 kotak.',
  },
];

// ---------- Tahap 5: Gelas Takaran (100% Measure: F -> A -> B -> B -> C Boss) ----------
const MEASURE_CURATED: MathDataChallenge[] = [
  {
    kind: 'mathdata',
    subMode: 'measure',
    id: 'ms-1',
    worldId: 'takaran',
    title: 'Tiga Gelas Air',
    curriculumPhase: 'F',
    skill: 'math-measure',
    objective: 'Mengukur volume menggunakan satuan tidak baku (gelas)',
    kStage: 'ki',
    pillarTags: ['M'],
    difficulty: 780,
    unit: 'gelas',
    maxLevel: 6,
    startAmount: 0,
    targetAmount: 3,
    cups: [
      { id: 'c1', label: '+1 gelas', amount: 1, icon: '🥛' },
      { id: 'c2', label: '+2 gelas', amount: 2, icon: '🫗' },
    ],
    liquidColor: '#38bdf8',
    goalEmoji: '💧',
    intro: 'Tuangkan air sampai tepat 3 gelas di wadah!',
    hint: 'Tuang +2 gelas lalu +1 gelas, atau +1 gelas sebanyak 3 kali.',
  },
  {
    kind: 'mathdata',
    subMode: 'measure',
    id: 'm-2',
    worldId: 'takaran',
    title: 'Takar Air 500 ml',
    curriculumPhase: 'A',
    skill: 'math-measure',
    objective: 'Mengukur volume baku (ml) dengan penjumlahan kelipatan 100',
    kStage: 'sho',
    pillarTags: ['M', 'PS'],
    difficulty: 980,
    unit: 'ml',
    maxLevel: 800,
    startAmount: 0,
    targetAmount: 500,
    cups: [
      { id: 'c100', label: '+100 ml', amount: 100, icon: '🥛' },
      { id: 'c200', label: '+200 ml', amount: 200, icon: '🫗' },
    ],
    liquidColor: '#38bdf8',
    goalEmoji: '💧',
    intro: 'Tuangkan air ke gelas ukur sampai tepat menyentuh garis 500 ml!',
    hint: 'Coba tuang 200 ml dua kali (400 ml), lalu tambah 100 ml.',
  },
  {
    kind: 'mathdata',
    subMode: 'measure',
    id: 'ms-3',
    worldId: 'takaran',
    title: 'Tambah & Kurang Air',
    curriculumPhase: 'B',
    skill: 'math-measure',
    objective: 'Mengatur volume dari isi awal menggunakan operasi tambah dan kurang',
    kStage: 'sho',
    pillarTags: ['M', 'PS'],
    difficulty: 1120,
    unit: 'ml',
    maxLevel: 800,
    startAmount: 200,
    targetAmount: 450,
    cups: [
      { id: 'p200', label: '+200 ml', amount: 200, icon: '🫗' },
      { id: 'p50', label: '+50 ml', amount: 50, icon: '🥛' },
      { id: 'm100', label: '-100 ml', amount: -100, icon: '🚰' },
    ],
    liquidColor: '#60a5fa',
    goalEmoji: '💧',
    intro: 'Wadah sudah berisi 200 ml. Atur sampai tepat 450 ml!',
    hint: 'Dari 200 ml, tambah 200 ml (jadi 400 ml) lalu tambah 50 ml.',
  },
  {
    kind: 'mathdata',
    subMode: 'measure',
    id: 'ms-4',
    worldId: 'takaran',
    title: 'Kurangi Kelebihan',
    curriculumPhase: 'B',
    skill: 'math-measure',
    objective: 'Menggunakan pengurangan takaran untuk mencapai target yang lebih rendah',
    kStage: 'ten',
    pillarTags: ['M', 'PS'],
    difficulty: 1200,
    unit: 'ml',
    maxLevel: 800,
    startAmount: 600,
    targetAmount: 350,
    cups: [
      { id: 'p50', label: '+50 ml', amount: 50, icon: '🥛' },
      { id: 'm100', label: '-100 ml', amount: -100, icon: '🚰' },
      { id: 'm200', label: '-200 ml', amount: -200, icon: '🪣' },
    ],
    liquidColor: '#60a5fa',
    goalEmoji: '💧',
    intro: 'Air di wadah kebanyakan (600 ml)! Kurangi sampai tepat 350 ml.',
    hint: 'Kurangi 200 ml (400), kurangi 100 ml (300), lalu tambah 50 ml (350).',
  },
  {
    kind: 'mathdata',
    subMode: 'measure',
    id: 'ms-5',
    worldId: 'takaran',
    title: 'Takaran Presisi 625 ml',
    curriculumPhase: 'C',
    skill: 'math-measure',
    objective: 'Merencanakan kombinasi multi-langkah satuan 250, 75, dan -100 ml',
    kStage: 'ketsu',
    pillarTags: ['M', 'PS'],
    difficulty: 1320,
    isBoss: true,
    unit: 'ml',
    maxLevel: 900,
    startAmount: 150,
    targetAmount: 625,
    cups: [
      { id: 'p250', label: '+250 ml', amount: 250, icon: '🫗' },
      { id: 'p75', label: '+75 ml', amount: 75, icon: '🥛' },
      { id: 'm100', label: '-100 ml', amount: -100, icon: '🚰' },
    ],
    liquidColor: '#818cf8',
    goalEmoji: '💧',
    intro: 'Tantangan Boss Takaran! Dari 150 ml, atur hingga tepat 625 ml.',
    hint: '150 + 250 + 250 = 650; kurangi 100 jadi 550; tambah 75 jadi 625!',
  },
];

// ---------- Tahap 6: Kebun Data (100% Chart: F -> A -> B -> B -> C Boss) ----------
const DATA_CURATED: MathDataChallenge[] = [
  {
    kind: 'mathdata',
    subMode: 'chart',
    id: 'dc-1',
    worldId: 'data',
    title: 'Piktogram Kebun',
    curriculumPhase: 'F',
    skill: 'data-chart',
    objective: 'Membandingkan banyaknya benda dari piktogram (paling banyak)',
    kStage: 'ki',
    pillarTags: ['M', 'L'],
    difficulty: 780,
    chartTitle: 'Hasil Panen Kebun',
    showIcons: true,
    bars: [
      { id: 'apel', label: 'Apel', emoji: '🍎', value: 5, color: '#f87171' },
      { id: 'pisang', label: 'Pisang', emoji: '🍌', value: 3, color: '#facc15' },
      { id: 'anggur', label: 'Anggur', emoji: '🍇', value: 2, color: '#a78bfa' },
    ],
    question: 'Buah mana yang PALING BANYAK dipanen?',
    choices: [
      { id: 'apel', label: 'Apel', emoji: '🍎' },
      { id: 'pisang', label: 'Pisang', emoji: '🍌' },
      { id: 'anggur', label: 'Anggur', emoji: '🍇' },
    ],
    answerId: 'apel',
    intro: 'Lihat grafik kebun! Temukan buah yang paling banyak.',
    hint: 'Cari tumpukan gambar buah yang paling tinggi.',
  },
  {
    kind: 'mathdata',
    subMode: 'chart',
    id: 'dc-1b',
    worldId: 'data',
    title: 'Hitung Ikon Grafik',
    curriculumPhase: 'A',
    skill: 'data-chart',
    objective: 'Membaca nilai spesifik dari piktogram batang',
    kStage: 'sho',
    pillarTags: ['M', 'L'],
    difficulty: 960,
    chartTitle: 'Permainan Favorit Kelas',
    showIcons: true,
    bars: [
      { id: 'bola', label: 'Bola', emoji: '⚽', value: 6, color: '#38bdf8' },
      { id: 'sepeda', label: 'Sepeda', emoji: '🚲', value: 4, color: '#fbbf24' },
      { id: 'catur', label: 'Catur', emoji: '♟️', value: 3, color: '#a78bfa' },
    ],
    question: 'Ada berapa anak yang suka Sepeda 🚲?',
    choices: [
      { id: 'n3', label: '3' },
      { id: 'n4', label: '4' },
      { id: 'n5', label: '5' },
      { id: 'n6', label: '6' },
    ],
    answerId: 'n4',
    intro: 'Hitung jumlah gambar sepeda pada grafik lalu pilih angkanya!',
    hint: 'Lihat batang Sepeda di tengah, ada 4 gambar sepeda.',
  },
  {
    kind: 'mathdata',
    subMode: 'chart',
    id: 'dc-2',
    worldId: 'data',
    title: 'Selisih Data Buku',
    curriculumPhase: 'B',
    skill: 'data-chart',
    objective: 'Menghitung selisih dua kategori pada diagram batang',
    kStage: 'sho',
    pillarTags: ['M', 'L', 'PS'],
    difficulty: 1140,
    chartTitle: 'Koleksi Buku Kelas',
    showIcons: false,
    bars: [
      { id: 'cerita', label: 'Cerita', emoji: '📕', value: 12, color: '#fb923c' },
      { id: 'komik', label: 'Komik', emoji: '📗', value: 7, color: '#34d399' },
      { id: 'teka', label: 'Teka-teki', emoji: '📘', value: 5, color: '#60a5fa' },
    ],
    question: 'Berapa SELISIH buku Cerita dan buku Teka-teki?',
    choices: [
      { id: 'n5', label: '5' },
      { id: 'n7', label: '7' },
      { id: 'n8', label: '8' },
      { id: 'n17', label: '17' },
    ],
    answerId: 'n7',
    intro: 'Bandingkan jumlah buku Cerita dan Teka-teki pada diagram.',
    hint: 'Cerita = 12, Teka-teki = 5. Kurangkan 12 − 5 = berapa?',
  },
  {
    kind: 'mathdata',
    subMode: 'chart',
    id: 'dc-3',
    worldId: 'data',
    title: 'Gabung Dua Data',
    curriculumPhase: 'B',
    skill: 'data-chart',
    objective: 'Menjumlahkan dua kategori tertentu pada diagram batang',
    kStage: 'ten',
    pillarTags: ['M', 'L', 'PS'],
    difficulty: 1220,
    chartTitle: 'Bintang Minggu Ini',
    showIcons: false,
    bars: [
      { id: 'senin', label: 'Senin', emoji: '⭐', value: 8, color: '#fbbf24' },
      { id: 'selasa', label: 'Selasa', emoji: '⭐', value: 6, color: '#38bdf8' },
      { id: 'rabu', label: 'Rabu', emoji: '⭐', value: 9, color: '#34d399' },
    ],
    question: 'Berapa jumlah bintang hari Senin DAN Rabu?',
    choices: [
      { id: 'n14', label: '14' },
      { id: 'n15', label: '15' },
      { id: 'n17', label: '17' },
      { id: 'n23', label: '23' },
    ],
    answerId: 'n17',
    intro: 'Hati-hati! Jumlahkan hanya hari Senin dan Rabu saja.',
    hint: 'Senin = 8, Rabu = 9. Berapa 8 + 9?',
  },
  {
    kind: 'mathdata',
    subMode: 'chart',
    id: 'dc-4',
    worldId: 'data',
    title: 'Total Seluruh Data',
    curriculumPhase: 'C',
    skill: 'data-chart',
    objective: 'Menghitung total keseluruhan data lintas seluruh batang grafik',
    kStage: 'ketsu',
    pillarTags: ['M', 'L', 'PS'],
    difficulty: 1320,
    isBoss: true,
    chartTitle: 'Pengunjung Perpustakaan',
    showIcons: false,
    bars: [
      { id: 'pagi', label: 'Pagi', emoji: '🌅', value: 14, color: '#fb923c' },
      { id: 'siang', label: 'Siang', emoji: '☀️', value: 11, color: '#38bdf8' },
      { id: 'sore', label: 'Sore', emoji: '🌇', value: 9, color: '#a78bfa' },
    ],
    question: 'Berapa TOTAL seluruh pengunjung hari ini?',
    choices: [
      { id: 'n25', label: '25' },
      { id: 'n32', label: '32' },
      { id: 'n34', label: '34' },
      { id: 'n36', label: '36' },
    ],
    answerId: 'n34',
    intro: 'Tantangan Boss Data! Jumlahkan pengunjung Pagi, Siang, dan Sore.',
    hint: 'Hitung 14 + 11 = 25, lalu 25 + 9 = berapa?',
  },
];

// ---------- Tahap 7: Gerbang Sortir (100% Logic Sort: F -> A -> A -> B -> C Boss) ----------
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
    objective: 'Mengklasifikasikan benda berdasarkan 1 atribut (bentuk) sambil mengabaikan warna',
    kStage: 'ki',
    pillarTags: ['L', 'CT'],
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
    objective: 'Menyortir bilangan menggunakan aturan perbandingan (> 5)',
    kStage: 'sho',
    pillarTags: ['M', 'L'],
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
    id: 'l-2b',
    worldId: 'logika',
    title: 'Genap & Ganjil',
    curriculumPhase: 'A',
    skill: 'logic',
    objective: 'Membedakan sifat bilangan genap dan bilangan ganjil',
    kStage: 'sho',
    pillarTags: ['M', 'L'],
    difficulty: 1020,
    intro: 'Pisahkan bilangan genap ke kiri, dan bilangan ganjil ke kanan!',
    hint: 'Bilangan genap bisa dibagi dua sama rata: 2, 4, 6, 8, 10.',
    ruleBadge: '2️⃣',
    ruleText: 'Bilangan GENAP ke kiri. Bilangan GANJIL ke kanan.',
    leftBinLabel: 'Genap',
    leftBinIcon: '2️⃣',
    rightBinLabel: 'Ganjil',
    rightBinIcon: '1️⃣',
    items: sortItems([
      { emoji: '4', label: '4', bin: 'left', num: 4 },
      { emoji: '7', label: '7', bin: 'right', num: 7 },
      { emoji: '10', label: '10', bin: 'left', num: 10 },
      { emoji: '5', label: '5', bin: 'right', num: 5 },
      { emoji: '8', label: '8', bin: 'left', num: 8 },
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
    objective: 'Menerapkan logika konjungsi DAN (2 syarat harus terpenuhi sekaligus)',
    kStage: 'ten',
    pillarTags: ['L', 'CT', 'PS'],
    difficulty: 1160,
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
  {
    kind: 'logic',
    subMode: 'sort',
    id: 'l-3b',
    worldId: 'logika',
    title: 'Gerbang BUKAN',
    curriculumPhase: 'C',
    skill: 'logic',
    objective: 'Menerapkan logika negasi (BUKAN) pada klasifikasi bentuk',
    kStage: 'ketsu',
    pillarTags: ['L', 'CT', 'PS'],
    difficulty: 1300,
    isBoss: true,
    intro: 'Tantangan Boss Logika! Hati-hati dengan kata BUKAN — pisahkan yang BUKAN kotak.',
    hint: 'Jika bentuknya bulat (bukan kotak), masukkan ke kiri.',
    ruleBadge: '🚫',
    ruleText: 'Yang BUKAN kotak ke kiri. Kotak ke kanan.',
    leftBinLabel: 'Bukan kotak',
    leftBinIcon: '✅',
    rightBinLabel: 'Kotak',
    rightBinIcon: '🟦',
    items: sortItems([
      { emoji: '🟢', label: 'Bulat hijau', bin: 'left' },
      { emoji: '🟥', label: 'Kotak merah', bin: 'right' },
      { emoji: '🔵', label: 'Bulat biru', bin: 'left' },
      { emoji: '🟩', label: 'Kotak hijau', bin: 'right' },
      { emoji: '🔴', label: 'Bulat merah', bin: 'left' },
    ]),
  },
];

// ---------- Tahap 9: Menara Detektif (100% Logic Deduce: A -> B -> B -> C Boss) ----------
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
  p: Pick<
    LogicDeduceChallenge,
    'id' | 'worldId' | 'title' | 'curriculumPhase' | 'difficulty' | 'answerId' | 'objective' | 'kStage'
  > & {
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
    pillarTags: ['L', 'PS'],
    question: 'Siapa yang sedang dicari detektif?',
    clues: p.rules.map((r) => clueFor(r, p.candidates)),
    intro: 'Detektif butuh bantuanmu! Baca petunjuk, lalu tebak siapa dia.',
    hint: 'Coret kartu yang tidak cocok dengan petunjuk, satu per satu.',
  };
}

const DEDUCE_CURATED: LogicDeduceChallenge[] = [
  deduce({
    id: 'd-0',
    worldId: 'detektif',
    title: 'Petunjuk Pertama',
    curriculumPhase: 'A',
    difficulty: 980,
    objective: 'Menemukan jawaban dari 2 petunjuk positif langsung',
    kStage: 'ki',
    answerId: 'p',
    candidates: [
      cand('c', '🐱', 'Kucing', '🎩', '🎈'),
      cand('p', '🐼', 'Panda', '🧢', '⚽'),
      cand('a', '🐶', 'Anjing', '🎩', '⚽'),
      cand('k', '🐰', 'Kelinci', '🧢', '🎈'),
    ],
    rules: [
      { attr: 'hat', value: '🧢', negate: false },
      { attr: 'item', value: '⚽', negate: false },
    ],
  }),
  deduce({
    id: 'd-1',
    worldId: 'detektif',
    title: 'Siapa Pembawa Apel?',
    curriculumPhase: 'B',
    difficulty: 1160,
    objective: 'Menggabungkan 1 petunjuk positif dan 1 petunjuk eliminasi',
    kStage: 'sho',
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
    id: 'l-4',
    worldId: 'detektif',
    title: 'Detektif Topi',
    curriculumPhase: 'B',
    difficulty: 1240,
    objective: 'Mengeliminasi kandidat menggunakan 3 petunjuk campuran',
    kStage: 'ten',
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
    id: 'd-2',
    worldId: 'detektif',
    title: 'Detektif Hebat',
    curriculumPhase: 'C',
    difficulty: 1340,
    objective: 'Melakukan penalaran deduktif penuh dari 3 petunjuk negasi',
    kStage: 'ketsu',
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

const bossOf = <T extends Challenge>(c: T): T => ({ ...c, isBoss: true, kStage: 'ketsu' });

// ---------- 9 Pure 1-Mechanic Worlds in Learning Trajectory Order (Tahap 1 -> Tahap 9) ----------
const RAW_WORLDS: WorldDef[] = [
  // Bagian 1: Fondasi Berpikir
  {
    id: 'pola',
    stageOrder: 1,
    chapter: 1,
    title: 'Hutan Pola',
    subtitle: 'Pola Gambar, Loncat Bilangan & Pola Tumbuh',
    mechanicLabel: 'Jembatan Pola',
    mechanic: 'pattern',
    icon: '🎵',
    themeClass: 'world-pola',
    domain: 'pattern',
    pillarTags: ['M', 'CT'],
    primarySkill: 'pattern',
    adaptiveSkill: 'pattern',
    storyIntro: 'Mulai petualangan dari mengenali keteraturan! Tambal jembatan pola dari bentuk warna hingga barisan angka.',
    challenges: PATTERN_CURATED,
  },
  {
    id: 'urutan',
    stageOrder: 2,
    chapter: 1,
    title: 'Lembah Robot',
    subtitle: 'Urutan Langkah, Debug Awal & Perulangan (Loop)',
    mechanicLabel: 'Blok Robot Dasar',
    mechanic: 'grid',
    icon: '🧭',
    themeClass: 'world-urutan',
    domain: 'ct',
    pillarTags: ['CT', 'M', 'PS'],
    primarySkill: 'sequencing',
    adaptiveSkill: 'sequencing',
    prerequisiteWorldId: 'pola',
    storyIntro: 'Pandu robot melangkah berurutan, perbaiki kode rusak, dan ringkas langkah berulang dengan blok Ulangi!',
    challenges: [
      't1-1',
      't1-2',
      't1-3',
      't5-1',
      't5-2',
      't1-4',
      't2-1',
      't2-2',
      't5-3',
      't2-3',
      't2-4',
      't1-5',
    ].map(gridFrom),
  },
  {
    id: 'matematika',
    stageOrder: 3,
    chapter: 1,
    title: 'Timbangan Awan',
    subtitle: 'Kesetaraan Bilangan, Perkalian & Kotak Misteri',
    mechanicLabel: 'Timbangan Kesetaraan',
    mechanic: 'balance',
    icon: '⚖️',
    themeClass: 'world-matematika',
    domain: 'math',
    pillarTags: ['M', 'PS'],
    primarySkill: 'math-balance',
    adaptiveSkill: 'math-balance',
    prerequisiteWorldId: 'pola',
    storyIntro: 'Pahami makna sama dengan (=)! Seimbangkan timbangan dari buah konkret hingga kotak misteri pra-aljabar.',
    challenges: BALANCE_CURATED,
  },

  // Bagian 2: Matematika & Data Terapan
  {
    id: 'pecahan',
    stageOrder: 4,
    chapter: 2,
    title: 'Taman Pecahan',
    subtitle: 'Berbagi Sama Rata, Pecahan Satuan & Pecahan Senilai',
    mechanicLabel: 'Pecahan Visual',
    mechanic: 'fraction',
    icon: '🍕',
    themeClass: 'world-pecahan',
    domain: 'math',
    pillarTags: ['M', 'PS'],
    primarySkill: 'math-fraction',
    adaptiveSkill: 'math-fraction',
    prerequisiteWorldId: 'matematika',
    storyIntro: 'Belajar pecahan tanpa rumus rumit! Bagi pizza, kue, dan kotak energi menjadi bagian yang sama besar.',
    challenges: FRACTION_CURATED,
  },
  {
    id: 'takaran',
    stageOrder: 5,
    chapter: 2,
    title: 'Gelas Takaran',
    subtitle: 'Pengukuran Volume (Gelas & ml) Multi-Langkah',
    mechanicLabel: 'Gelas Ukur',
    mechanic: 'measure',
    icon: '💧',
    themeClass: 'world-takaran',
    domain: 'math',
    pillarTags: ['M', 'PS'],
    primarySkill: 'math-measure',
    adaptiveSkill: 'math-measure',
    prerequisiteWorldId: 'matematika',
    storyIntro: 'Latih strategi pengukuran! Kombinasikan gelas takar tambah dan kurang sampai menyentuh garis target.',
    challenges: MEASURE_CURATED,
  },
  {
    id: 'data',
    stageOrder: 6,
    chapter: 2,
    title: 'Kebun Data',
    subtitle: 'Piktogram, Diagram Batang, Selisih & Total Data',
    mechanicLabel: 'Grafik & Data',
    mechanic: 'chart',
    icon: '📊',
    themeClass: 'world-data',
    domain: 'logic',
    pillarTags: ['M', 'L', 'PS'],
    primarySkill: 'data-chart',
    adaptiveSkill: 'data-chart',
    prerequisiteWorldId: 'matematika',
    storyIntro: 'Ubah informasi jadi keputusan! Amati piktogram dan diagram batang untuk menjawab pertanyaan data.',
    challenges: DATA_CURATED,
  },

  // Bagian 3: Logika & Algoritma Lanjut
  {
    id: 'logika',
    stageOrder: 7,
    chapter: 3,
    title: 'Gerbang Sortir',
    subtitle: 'Klasifikasi Atribut, Perbandingan, DAN & BUKAN',
    mechanicLabel: 'Penyortir Logika',
    mechanic: 'logic-sort',
    icon: '🔮',
    themeClass: 'world-logika',
    domain: 'logic',
    pillarTags: ['L', 'CT', 'PS'],
    primarySkill: 'logic',
    adaptiveSkill: 'logic',
    prerequisiteWorldId: 'pola',
    storyIntro: 'Penjaga gerbang menguji ketelitian aturanmu! Pilah benda dan angka dengan syarat DAN serta BUKAN.',
    challenges: LOGIC_SORT_CURATED,
  },
  {
    id: 'percabangan',
    stageOrder: 8,
    chapter: 3,
    title: 'Pulau Percabangan',
    subtitle: 'Keputusan Otomatis: Jika & Jika / Selain Itu',
    mechanicLabel: 'Blok Kondisi (If / Else)',
    mechanic: 'grid',
    icon: '🔀',
    themeClass: 'world-percabangan',
    domain: 'logic',
    pillarTags: ['CT', 'L', 'PS'],
    primarySkill: 'conditionals',
    adaptiveSkill: 'conditionals',
    prerequisiteWorldId: 'urutan',
    storyIntro: 'Ajari robot mengambil keputusan sendiri! Gunakan blok Jika dan Jika / Selain Itu saat bertemu permata atau tembok.',
    challenges: [
      EXTRA_GRID_LEVELS['t4-0'],
      ...['t4-1', 't4-2', 't4-3'].map(gridFrom),
      EXTRA_GRID_LEVELS['t4-4'],
    ],
  },
  {
    id: 'fungsi',
    stageOrder: 9,
    chapter: 3,
    title: 'Pulau Fungsi',
    subtitle: 'Dekomposisi Masalah & Paket Fungsi (A & B)',
    mechanicLabel: 'Blok Paket Fungsi',
    mechanic: 'grid',
    icon: '🧩',
    themeClass: 'world-rakit',
    domain: 'ct',
    pillarTags: ['CT', 'PS'],
    primarySkill: 'functions',
    adaptiveSkill: 'sequencing',
    prerequisiteWorldId: 'percabangan',
    storyIntro: 'Pecah langkah panjang menjadi potongan kecil yang bisa dipakai ulang! Susun Paket A dan Paket B.',
    challenges: [
      ...['t3-1', 't3-2', 't3-3'].map(gridFrom),
      EXTRA_GRID_LEVELS['t3-4'],
    ],
  },
  {
    id: 'detektif',
    stageOrder: 10,
    chapter: 3,
    title: 'Menara Detektif',
    subtitle: 'Penalaran Deduktif & Eliminasi Bukti',
    mechanicLabel: 'Detektif Deduksi',
    mechanic: 'logic-deduce',
    icon: '🔍',
    themeClass: 'world-bengkel',
    domain: 'logic',
    pillarTags: ['L', 'PS'],
    primarySkill: 'logic',
    adaptiveSkill: 'logic',
    prerequisiteWorldId: 'logika',
    storyIntro: 'Puncak latihan nalar! Gabungkan seluruh petunjuk positif dan negatif untuk menemukan satu-satunya jawaban.',
    challenges: DEDUCE_CURATED,
  },
];

export const WORLDS: WorldDef[] = RAW_WORLDS.map((w) => ({
  ...w,
  challenges: w.challenges.map((c, i, arr) => (i === arr.length - 1 ? bossOf(c) : c)),
}));

export const ALL_CHALLENGES: Challenge[] = WORLDS.flatMap((w) => w.challenges);

export function findChallengeById(id: string): Challenge | undefined {
  return ALL_CHALLENGES.find((c) => c.id === id) ?? PLACEMENT_CHALLENGES.find((c) => c.id === id);
}

export function worldOf(c: Challenge): WorldDef | undefined {
  return WORLDS.find((w) => w.challenges.some((x) => x.id === c.id));
}

// ---------- Placement ("Tes Cepat" — 4 pilar Matematika, Pola, Pengukuran, Logika) ----------
export const PLACEMENT_CHALLENGES: Challenge[] = [
  {
    kind: 'pattern',
    id: 'pl-1',
    worldId: 'pola',
    title: 'Tes Pola',
    curriculumPhase: 'A',
    skill: 'pattern',
    objective: 'Kalibrasi pengenalan pola bilangan',
    pillarTags: ['CT', 'M'],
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
    objective: 'Kalibrasi kesetaraan perkalian',
    kStage: 'ten',
    mode: 'add-weights',
    leftTokens: [{ kind: 'group', times: 4, each: 3, emoji: '📦' }],
    rightTokens: [{ kind: 'number', value: 5 }],
    targetAnswer: 7,
    values: [6, 7, 8, 9],
    intro: 'Tes cepat! Seimbangkan timbangannya.',
    hint: '4 × 3 = 12. Lalu 5 ditambah berapa jadi 12?',
  }),
  {
    kind: 'mathdata',
    subMode: 'measure',
    id: 'pl-3',
    worldId: 'takaran',
    title: 'Tes Takaran',
    curriculumPhase: 'B',
    skill: 'math-measure',
    objective: 'Kalibrasi pengukuran multi-langkah',
    pillarTags: ['M', 'PS'],
    difficulty: 1160,
    unit: 'ml',
    maxLevel: 600,
    startAmount: 100,
    targetAmount: 400,
    cups: [
      { id: 'c100', label: '+100 ml', amount: 100, icon: '🥛' },
      { id: 'c200', label: '+200 ml', amount: 200, icon: '🫗' },
    ],
    liquidColor: '#38bdf8',
    goalEmoji: '💧',
    intro: 'Tes cepat Pengukuran! Wadah berisi 100 ml, tuangkan sampai tepat 400 ml.',
    hint: 'Tambahkan 200 ml lalu 100 ml agar pas 400 ml.',
  },
  deduce({
    id: 'pl-4',
    worldId: 'detektif',
    title: 'Tes Detektif',
    curriculumPhase: 'C',
    difficulty: 1340,
    objective: 'Kalibrasi penalaran deduktif',
    kStage: 'ketsu',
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
  { id: 'math-explorer', icon: '⚖️', title: 'Jagoan Matematika', desc: 'Menyelesaikan tantangan matematika' },
  { id: 'logic-explorer', icon: '🔮', title: 'Penjelajah Logika', desc: 'Menyelesaikan tantangan logika' },
  { id: 'data-explorer', icon: '📊', title: 'Detektif Data', desc: 'Menyelesaikan tantangan baca grafik' },
  { id: 'resilient-hero', icon: '💪', title: 'Pantang Menyerah', desc: 'Berhasil memperbaiki setelah mencoba lagi' },
  { id: 'all-pillars', icon: '🏆', title: 'Empat Pilar', desc: 'Mencoba seluruh 4 pilar LogiPlay' },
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
