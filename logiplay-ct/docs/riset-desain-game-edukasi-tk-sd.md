# Riset Desain: Game Berpikir Komputasional, Matematika & Logika (TK–SD) dengan Mode Petualangan Adaptif

| Atribut | Detail |
| :--- | :--- |
| **Proyek** | LogiPlay / EduGames |
| **Jenis dokumen** | Riset pendahuluan (input untuk PRD v2) |
| **Tanggal** | 9 Desember 2026 |
| **Basis** | PRD v1.1, kode di repo saat ini, dan riset literatur/benchmark |
| **Visi baru** | Game web yang mudah dipahami anak TK–SD, mencakup berpikir komputasional (CT), matematika, dan logika, dengan **Mode Petualangan** yang tingkat kesulitannya menyesuaikan kemampuan pemain |

> [!NOTE]
> Ringkasan teori dan benchmark disusun dari pengetahuan umum bidang *learning sciences* dan pencarian web. Angka ambang (misalnya 75–85%, ukuran target sentuh) adalah **titik awal desain yang harus divalidasi lewat playtest**, bukan kebenaran mutlak. Poin yang ditandai ⚠️ perlu diverifikasi ke sumber primer sebelum dijadikan keputusan produk.

---

## 1. Ringkasan Eksekutif & Posisi Proyek Saat Ini

### 1.1 Kesimpulan utama

1. **Fondasi sudah kuat, fokusnya masih CT murni.** Repo punya PWA offline-first, mesin evaluator blok, dan 18 level. Yang belum ada: matematika & logika sebagai mekanik inti, mode petualangan, dan adaptasi kesulitan.
2. **Kunci "mudah dipahami" = kurangi beban kognitif dan hilangkan kebutuhan membaca.** Satu konsep baru per satu atau dua level, onboarding lewat demonstrasi (bukan teks), umpan balik instan, dan gagal yang aman.
3. **Matematika & logika harus menjadi mekanik, bukan kuis tempelan** (*intrinsic integration*). Contoh: loop = perkalian berulang, kondisi = klasifikasi himpunan, debugging = deduksi.
4. **Adaptif cukup dibuat ringan di sisi klien.** Rekomendasi: *Skill-Elo per keterampilan + guardrail aturan*, disimpan di IndexedDB. Ini sejalan dengan prinsip *offline-first* dan *zero-PII*. BKT dan *reinforcement learning* ditunda.
5. **Mode Petualangan = peta dunia + node tantangan + boss + koleksi kosmetik**, tanpa nyawa habis, iklan, atau papan peringkat publik.

### 1.2 Kondisi repo saat ini

| Area | Kondisi | Berkas |
| :--- | :--- | :--- |
| Spesifikasi | PRD v1.1: 5 pulau × 10 level (MVP 25–30) | [PRD v1.1](../prd_aplikasi_web_game_edukasi_berpikir_komputasional_v1_1.md) |
| Frontend | Vite + React + TS, PWA, IndexedDB, Web Speech `id-ID` | `web/src/` |
| Mesin | Evaluator blok murni TS: `forward/left/right/repeat/if/call A,B`; kondisi `ahead-wall/gem/goal`; batas 5000 langkah, kedalaman panggilan 16 | [engine.ts](../web/src/game/engine.ts) |
| Level | 18 level MVP (hardcoded), fase `TK/SD1/SD2` | [levels.ts](../web/src/game/levels.ts) |
| Verifikasi | Pemeriksa solvability semua level | [engine.check.ts](../web/src/game/engine.check.ts) |
| Penyimpanan | IndexedDB + antrean sinkron | [storage.ts](../web/src/game/storage.ts), [api.ts](../web/src/game/api.ts) |
| Backend | Rust (Axum, SQLx, SQLite), opsional, **belum dikompilasi** | [main.rs](../server/src/main.rs) |

### 1.3 Celah menuju visi baru

| # | Celah | Dampak |
| :--- | :--- | :--- |
| G1 | Semua level berbasis *robot di grid*. Belum ada mekanik matematika (bilangan, pola angka, timbangan) dan logika (klasifikasi, kebenaran). | Cakupan "matematik & logika" belum terpenuhi. |
| G2 | Label fase `SD1` = kelas 1–3 dan `SD2` = kelas 4–6 **tidak selaras** dengan Kurikulum Merdeka (Fase A: 1–2, B: 3–4, C: 5–6). | Sulit memetakan capaian ke kurikulum. Pertimbangkan 4 fase (lihat §2.1). |
| G3 | Progresi statis (Level N → N+1) dan level hardcoded. | Anak cepat bosan atau macet; tidak ada penyesuaian. |
| G4 | Instruksi memakai teks (`intro`, `hint`) walau ada narasi suara. Web Speech API tidak konsisten antarperangkat. | Risiko untuk TK prabaca. |
| G5 | Belum ada lapisan petualangan: cerita, boss, koleksi, peta dunia. | Motivasi jangka panjang rendah. |
| G6 | README: blok drag-and-drop belum ada (tap-to-add), `if` tanpa `else`, Fungsi B belum dipakai. | Sudah diketahui; masuk roadmap. |

---

## 2. Landasan Pedagogis & Keselarasan Kurikulum

### 2.1 Tahap kognitif × CPA × kurikulum

| Usia | Tahap Piaget | Fase CPA (Bruner) | Kurikulum Merdeka | Implikasi desain |
| :--- | :--- | :--- | :--- | :--- |
| 4–6 | Praoperasional | **Concrete** (menyentuh, memindahkan objek) | Fase Fondasi (PAUD/TK) | Manipulasi langsung, ikon, suara, 1 langkah = 1 aksi, tanpa abstraksi simbol |
| 7–8 | Operasional konkret awal | Concrete → **Pictorial** | Fase A (kelas 1–2) | Gambar + angka sederhana, urutan 3–6 langkah, loop dengan angka kecil |
| 9–10 | Operasional konkret | **Pictorial** | Fase B (kelas 3–4) | Pola, perkalian sebagai pengulangan, fungsi sederhana, kondisi `jika` |
| 11–12 | Transisi ke formal | Pictorial → **Abstract** | Fase C (kelas 5–6) | Variabel/kondisi majemuk, optimasi, deduksi, pra-aljabar |

**Rekomendasi G2:** ganti `TK | SD1 | SD2` menjadi `F` (Fondasi), `A`, `B`, `C`, atau pertahankan 3 label tetapi tambahkan atribut `kurikulumFase` pada tiap level agar bisa dipetakan. ⚠️ Pembagian Piaget per umur hanyalah pendekatan; perbedaan antaranak besar, sehingga adaptasi (§6) lebih penting daripada label usia.

**Bebras Indonesia:** soal *Computational Thinking* tanpa komputer, kategori awal untuk anak kecil/SD (SiKecil, Siaga). ⚠️ Rentang kelas per kategori perlu dicek ke situs resmi Bebras Indonesia. Gunakan gaya soalnya (cerita pendek, visual, satu ide) sebagai inspirasi bank teka-teki.

### 2.2 Matriks integrasi tiga pilar (CT × Matematika × Logika)

Prinsip: **satu aksi di game melatih ketiganya sekaligus.**

| Pilar CT | TK (4–6) | SD Rendah (7–9) | SD Tinggi (10–12) |
| :--- | :--- | :--- | :--- |
| **Urutan / Algoritma** | Urutan kegiatan; hitung langkah 1–5; maju/mundur di garis bilangan | Rute di grid; hitung langkah sampai 20; penjumlahan/pengurangan lewat langkah | Rute multi-tujuan, optimasi jumlah blok; koordinat `(x, y)` |
| **Pola & Perulangan** | Pola AB, ABC (warna/bentuk/bunyi); lanjutkan pola | `Ulangi N×`; lompat hitung (2, 5, 10); pola bilangan | Loop bersarang = perkalian & luas persegi panjang; pola tumbuh (barisan) |
| **Dekomposisi** | Bagian-bagian benda (rumah dari bentuk); 3 tahap urut | Misi multi-tahap; pecah angka (7 = 3 + 4); pecahan sederhana (½) | Fungsi/Paket A & B; soal cerita multi-langkah; pecahan senilai |
| **Abstraksi & Kondisi** | Kelompokkan satu atribut (warna *atau* bentuk) | `Jika… maka…`; Venn dua kelompok; bandingkan `>`, `<`, `=` | `Jika/Selain itu`, `DAN/ATAU/BUKAN`; himpunan; pilih informasi relevan |
| **Debugging & Evaluasi** | Temukan 1 blok salah | Urutan tertukar, angka loop salah | Beberapa bug tersembunyi; timbangan keseimbangan (`x + 3 = 7`); deduksi |

### 2.3 Konsep matematika & logika yang dicakup (usulan)

- **Bilangan:** pencacahan, bandingkan, tambah/kurang, lompat hitung, perkalian sebagai pengulangan, pecahan sederhana.
- **Geometri & ruang:** bentuk, arah (kiri/kanan relatif), grid, koordinat, simetri sederhana.
- **Pola & aljabar awal:** pola berulang dan tumbuh, kesetaraan (timbangan), nilai tak diketahui.
- **Logika:** klasifikasi, `jika-maka`, `DAN/ATAU/BUKAN`, eliminasi, deduksi (teka-teki "siapa yang…").
- **Pemecahan masalah:** rencanakan sebelum menjalankan, uji, perbaiki.

---

## 3. Benchmark Game Edukasi & Prinsip Desain

### 3.1 Perbandingan

| Produk | Fokus | Usia kasar | Kekuatan yang bisa ditiru | Hal yang perlu dihindari |
| :--- | :--- | :--- | :--- | :--- |
| **Lightbot** | Urutan, loop, prosedur, kondisi | 4+ ⚠️ | Mekanik tunggal sangat jelas; kurva konsep rapi; loop/prosedur diperkenalkan bertahap | Terlalu sempit (hanya satu jenis puzzle); tidak ada matematika eksplisit |
| **codeSpark Academy** | Pemrograman visual tanpa kata, kreasi | 4–10 | UI bebas teks; ikon; mode kreatif (membuat game sendiri) | Fitur kreasi butuh skala besar; model langganan bukan target kita |
| **DragonBox** | Bilangan & aljabar lewat puzzle | 4–12+ | Menyembunyikan aturan formal di balik mekanik; transisi bertahap ke simbol | Membutuhkan desain mekanik orisinal per konsep (mahal) |
| **Prodigy Math** | Latihan matematika kurikulum dalam RPG | 6–14 | Dunia petualangan, avatar, koleksi; adaptif | Soal matematika terpisah dari mekanik pertempuran (*chocolate-covered broccoli*); tekanan pembelian/keanggotaan |
| **Kodable** | CS K–5, menuju sintaks | 5–11 | Jalur belajar terstruktur; Creator terintegrasi | Perlu pendamping/guru di banyak fitur |
| **Bebras** | Teka-teki CT tanpa komputer | SD–SMA | Cerita pendek + satu ide kuat; cocok untuk bank *stretch* | Format kompetisi/kuis, kurang kontinu |

> ⚠️ Rentang usia di tabel adalah perkiraan umum dan dapat berubah; cek halaman resmi tiap produk bila ingin dikutip.

### 3.2 Tiga prinsip yang diadopsi

1. **Hindari *chocolate-covered broccoli*.** Jangan menyisipkan kuis matematika sebagai "gerbang" yang tidak terkait mekanik. Pelajaran harus menjadi cara bermain.
2. **Intrinsic integration** (Habgood & Ainsworth, 2011). Konten (misalnya perkalian) = mekanik inti (loop menggandakan langkah). Anak berlatih tanpa merasa "mengerjakan soal".
3. **Stealth assessment** (Shute). Ukur penguasaan dari perilaku bermain (percobaan, hint, efisiensi), bukan dari ujian. Ini juga bahan baku sistem adaptif (§6).

---

## 4. UX Anak: Membuat Game Mudah Dipahami

Sintesis panduan umum UX untuk anak (antara lain Nielsen Norman Group), teori beban kognitif, dan praktik game anak.

### 4.1 Segmentasi pengguna

| Kelompok | Karakteristik | Aturan desain utama |
| :--- | :--- | :--- |
| 4–6 th | Belum/awal membaca, fokus pendek, motorik halus berkembang, sering salah sentuh | Tanpa teks wajib, target besar, narasi suara, 1 aksi per langkah |
| 7–9 th | Membaca kalimat pendek, mulai paham sebab-akibat | Ikon + label pendek, tombol ulang audio, mode langkah per langkah |
| 10–12 th | Perencanaan multi-langkah, ingin tantangan dan kustomisasi | Optimasi, bintang efisiensi, cerita lebih kaya, kustomisasi avatar |

### 4.2 Aturan "mudah dipahami" (checklist desain)

| # | Aturan | Penerapan konkret |
| :--- | :--- | :--- |
| U1 | **Satu konsep baru per 1–2 level** (*progressive disclosure*) | Level baru hanya menambah satu elemen: blok baru, rintangan baru, atau aturan baru |
| U2 | **Zero-reading, show-don't-tell** | Tangan animasi (*ghost hand*) di level 1 tiap konsep; narasi 3–6 detik; tombol 🔊 ulang selalu terlihat |
| U3 | **Level pertama anti-salah** | Palet hanya 1 blok yang relevan; tidak mungkin buntu |
| U4 | **Batasi opsi (beban kognitif)** | Palet: TK 1–3 blok, SD rendah 3–5, SD tinggi 5–7 (usulan awal, validasi playtest) |
| U5 | **Ikon + bentuk + warna** | Ramah buta warna; jangan hanya warna sebagai pembeda |
| U6 | **Target sentuh besar** | ≥ 64×64 px (TK), ≥ 48×48 px (SD); jarak antar tombol lega |
| U7 | **Interaksi sederhana** | Tap-to-add sebagai default; drag-and-drop opsional dengan magnet kuat; tanpa gestur multi-jari/tekan lama |
| U8 | **Umpan balik instan** | Respons visual + bunyi pada setiap sentuhan (idealnya < 100 ms); animasi eksekusi yang menyorot blok aktif |
| U9 | **Gagal itu aman** | Tanpa nyawa, tanpa timer punitif (TK/SD rendah); kegagalan menyorot blok bermasalah sebagai petunjuk |
| U10 | **Maskot pemandu konsisten** | Satu karakter; suara hangat; ekspresi bereaksi pada sukses/gagal |
| U11 | **Tipografi bila ada teks** | Sans-serif besar, kontras tinggi, kalimat ≤ 6 kata |
| U12 | **Aman (walled garden)** | Tanpa iklan, tautan keluar, chat, atau papan peringkat publik; gerbang dewasa untuk pengaturan |
| U13 | **Muat cepat** | Aset ringan (SVG/WebP), FCP < 3 dtk di 4G, layar muat yang menghibur |

### 4.3 Audio & narasi

- Web Speech API (saat ini) kualitas dan ketersediaan suara `id-ID` **berbeda antarperangkat**. Risiko: tidak ada suara sama sekali di sebagian Chromebook/tablet.
- **Rekomendasi:** rekam atau pra-render (TTS berkualitas) kalimat narasi menjadi berkas audio terkompresi (OGG/MP3), simpan di service worker cache. Pertahankan Web Speech sebagai *fallback*.
- Naskah: kalimat pendek, kata kerja aktif, konsisten ("Ayo!", "Coba lagi ya!"). Satu klip = satu instruksi.

### 4.4 Protokol validasi: *silent playtesting*

| Hal | Ketentuan |
| :--- | :--- |
| Sampel | 15–25 anak lintas usia (PRD v1.1) |
| Prosedur | Anak bermain **tanpa penjelasan**; peneliti mengamati dan mencatat titik bingung |
| Metrik | Penyelesaian level ≥ 80%; pemicu hint karena diam di level 1–2 < 25%; pemulihan mandiri setelah gagal ≥ 70% |
| Kualitatif | Salah sentuh, ikon yang disalahartikan, ekspresi frustrasi/bosan, apakah anak paham tujuan tanpa suara |
| Tindak lanjut | Level dengan penyelesaian < 65% direvisi (selaras PRD v1.1) |

---

## 5. Desain Mode Petualangan

### 5.1 Struktur dunia

```mermaid
flowchart TD
    A["Mulai: pilih avatar"] --> B["Peta Dunia"]
    B --> C["Dunia (tema belajar)"]
    C --> D["Node Tantangan"]
    D --> E{"Jenis node"}
    E --> F["Eksplorasi: belajar konsep baru"]
    E --> G["Latihan adaptif"]
    E --> H["Teka-teki Boss"]
    E --> I["Tantangan Bintang (opsional)"]
    F --> J["Hadiah: stiker, aksesori, bagian peta"]
    G --> J
    H --> K["Gerbang ke Dunia berikutnya"]
    I --> J
```

- **Node Eksplorasi:** memperkenalkan satu konsep dengan level pemandu (tangan animasi, palet minimal).
- **Node Latihan Adaptif:** soal dipilih/dihasilkan sesuai kemampuan (§6); anak tidak melihat "level sulit/mudah", hanya "petualangan berikutnya".
- **Boss (Teka-teki besar):** gabungan konsep dunia itu; membuka dunia berikutnya.
- **Tantangan Bintang (opsional):** target efisiensi untuk anak yang ingin lebih; tidak menghalangi progres.

### 5.2 Usulan 6 dunia (memperluas 5 pulau PRD)

| # | Dunia | Tema CT | Matematika | Logika | Mekanik inti (usulan) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **Lembah Langkah** | Urutan | Hitung langkah, garis bilangan | Sebab-akibat | Robot di grid (sudah ada) |
| 2 | **Hutan Irama** | Pola & loop | Pola bilangan, lompat hitung, perkalian | Prediksi | Lengkapi pola; blok `Ulangi` (sudah ada) |
| 3 | **Timbangan Awan** *(baru)* | Kesetaraan | Tambah/kurang, nilai tak diketahui | Penalaran | Timbangan seimbang: pindah benda/angka ke dua sisi |
| 4 | **Pulau Rakit** | Dekomposisi | Pecahan, bentuk, soal multi-langkah | Perencanaan | Paket A/B; rakit bertahap |
| 5 | **Gerbang Saring** | Abstraksi & kondisi | Bandingkan, himpunan | `jika/selain itu`, `DAN/ATAU/BUKAN` | Mesin sortir; robot ber-sensor |
| 6 | **Menara Detektif** | Debugging | Deduksi angka | Eliminasi, bukti | Kode rusak; langkah-per-langkah; teka-teki "siapa yang…" |

Urutan peta dibuat longgar (seperti PRD): level pertama beberapa dunia terbuka agar anak memilih sesuai minat.

### 5.3 Loop motivasi sehat

- **Kemenangan kecil tiap 1–3 menit:** stiker, animasi maskot, bagian peta yang terbuka.
- **Penghargaan intrinsik:** bintang 1–3 (efisiensi), aksesori avatar, evolusi maskot. **Tanpa** gacha, mata uang berbayar, iklan, atau papan peringkat publik.
- **Pengingat istirahat:** setelah ±20 menit aktif, maskot "mengantuk" dan mengajak peregangan.
- **Tanpa hukuman:** gagal tidak mengurangi apa pun. Hanya ada "coba lagi".

### 5.4 Titik masuk tanpa formulir umur

- Tidak ada pertanyaan umur (zero-PII dan tanpa friksi).
- **Placement terselubung:** 3–5 puzzle singkat pertama bertindak sebagai *stealth placement*; hasilnya mengisi nilai awal profil keterampilan (§6.3).
- **Gerbang lompat:** anak yang merasa mudah dapat menekan ikon roket di gerbang dunia untuk satu tantangan uji (selaras PRD v1.1).

---

## 6. Kesulitan Adaptif (Dynamic Difficulty Adjustment)

### 6.1 Landasan

- **Zone of Proximal Development** (Vygotsky): tugas sedikit di atas kemampuan mandiri, dengan bantuan terukur.
- **Flow** (Csíkszentmihályi): keseimbangan tantangan dan keterampilan; terlalu sulit → cemas, terlalu mudah → bosan.
- **Target praktis:** tingkat keberhasilan yang cukup tinggi supaya anak tidak putus asa, tetapi masih menantang. Titik awal desain: **sekitar 75–85% sukses dalam 1–2 percobaan** ⚠️ (heuristik; validasi lewat telemetri/playtest, bukan angka baku).

### 6.2 Perbandingan algoritma

| Pendekatan | Cara kerja singkat | Kelebihan | Kekurangan | Cocok sekarang? |
| :--- | :--- | :--- | :--- | :--- |
| **Aturan / tangga (staircase)** | Naik setelah N sukses, turun setelah M gagal | Sederhana, transparan, mudah diuji | Kasar; tidak mengenali keterampilan berbeda | Ya, sebagai **guardrail** |
| **Elo per keterampilan** | Anak dan tantangan sama-sama punya rating; update setelah tiap percobaan | Ringan, jalan di klien, mudah diterangkan, butuh sedikit data | Perlu kalibrasi rating tantangan; asumsi satu dimensi per keterampilan | **Ya, inti** |
| **Bayesian Knowledge Tracing** | Probabilitas "sudah menguasai" per komponen pengetahuan: `P(L0), P(T), P(G), P(S)` | Berbasis teori, menghasilkan "penguasaan" | Parameter butuh data nyata untuk dipasang; lebih rumit | Tunda (setelah ada data telemetri) |
| **Reinforcement learning** | Agen belajar kebijakan kesulitan | Potensi personalisasi tinggi | Butuh data besar, sulit dijelaskan, risiko privasi | Tidak untuk fase awal |

**Rumus Elo (untuk implementasi):**

- Probabilitas sukses yang diharapkan: $E = \dfrac{1}{1 + 10^{(R_c - R_p)/400}}$
- Pembaruan rating pemain: $R_p' = R_p + K\,(S - E)$

Keterangan: $R_p$ rating pemain pada suatu keterampilan, $R_c$ rating tantangan, $S$ skor hasil (1 sukses, 0 gagal; boleh pecahan, mis. 0,7 bila sukses dengan hint), $K$ besar di awal (±40) lalu mengecil (±16).

### 6.3 Arsitektur yang direkomendasikan: Skill-Elo + guardrail (di klien)

```mermaid
flowchart LR
    P["Aksi bermain"] --> S["Sinyal stealth assessment"]
    S --> U["Perbarui Skill-Elo per SkillTag"]
    U --> G["Guardrail aturan"]
    G --> N["selectNextChallenge"]
    N --> L{"Tuas"}
    L --> L1["Pilih cabang: Bridge / Core / Stretch"]
    L --> L2["Parameter generator level"]
    L --> L3["Scaffolding dinamis"]
```

**Sinyal (tanpa PII):** sukses/gagal, jumlah percobaan, hint terpakai, rasio blok vs `optimal`, durasi aktif vs diam, pola kesalahan berulang (misalnya selalu menabrak di belokan).

**Tiga tuas adaptasi:**

1. **Cabang level:** *Bridge* (jembatan/remedial, satu langkah lebih mudah), *Core* (jalur utama), *Stretch* (lebih menantang atau lompat konsep).
2. **Parameter generator:** ukuran grid, jumlah rintangan, rentang angka, kedalaman loop/kondisi, batas jumlah blok.
3. **Scaffolding dinamis:** seberapa banyak bantuan visual (jalur bayangan, sorot blok), penyempitan palet sementara, apakah hint otomatis muncul.

**Guardrail anti-frustrasi dan anti-bosan:**

| Situasi | Respons (tanpa hukuman) |
| :--- | :--- |
| Gagal 1× | Sorot blok penyebab (sudah ada di PRD) |
| Gagal 2× | Hint audio + visual arah umum |
| Gagal 3× | Tawarkan *ghost slot* satu langkah kunci **dan** turunkan tuas ke *Bridge* untuk node berikutnya |
| 3 level beruntun bintang 3 tanpa hint | Tawarkan *Stretch* / lompatan konsep; naikkan rating lebih cepat |
| Pola diam lama (idle) | Maskot menyapa; setelah ±12 dtk tampilkan hint (selaras PRD) |
| Setelah ±20 menit aktif | Ajakan istirahat |
| Anak terus mengulang level mudah | Tawarkan node baru; jangan paksa naik |

**Aturan keselamatan:** adaptasi tidak boleh *menyembunyikan* konsep wajib. Anak yang berkali-kali lolos lewat *Bridge* tetap mencapai syarat penguasaan sebelum boss.

### 6.4 Blueprint tipe data (TypeScript, usulan)

```ts
// Keterampilan yang dilacak (satu rating Elo per tag)
type SkillTag =
  | 'sequencing' | 'turning' | 'loops' | 'nested-loops'
  | 'functions' | 'conditionals' | 'compound-conditions'
  | 'debugging' | 'pattern-recognition' | 'counting'
  | 'addition-subtraction' | 'multiplication' | 'fractions'
  | 'equality' | 'classification' | 'deduction';

interface SkillRating {
  rating: number;      // Elo, mulai ±1000 atau dari placement
  attempts: number;    // untuk menurunkan K
  lastPlayedAt: number;
  mastered: boolean;   // melewati ambang + stabil beberapa percobaan
}

interface PlayerSkillProfile {
  schemaVersion: number;
  skills: Partial<Record<SkillTag, SkillRating>>;
  recent: AttemptSignal[];   // jendela terakhir untuk guardrail
}

interface AttemptSignal {
  levelId: string;
  success: boolean;
  attempts: number;
  hintsUsed: number;
  blockCount: number;
  optimal: number;
  activeMs: number;
  idleMs: number;
}

interface ChallengeMeta {
  id: string;
  skills: SkillTag[];       // keterampilan yang diuji
  difficulty: number;       // rating tantangan (Rc)
  branch: 'bridge' | 'core' | 'stretch';
  generatorParams?: Record<string, number>;
}

// Memilih tantangan berikutnya (pseudocode)
function selectNextChallenge(
  profile: PlayerSkillProfile,
  pool: ChallengeMeta[],
  context: { worldId: string; nodeKind: 'explore' | 'practice' | 'boss' },
): ChallengeMeta {
  // 1. tentukan skill target dari node (atau skill terlemah yang relevan)
  // 2. hitung E = P(sukses) untuk tiap kandidat
  // 3. pilih kandidat dengan E mendekati target (±0.8)
  // 4. terapkan guardrail (gagal beruntun -> bridge, streak -> stretch)
  // 5. pastikan syarat penguasaan wajib untuk boss terpenuhi
}
```

> [!IMPORTANT]
> Semua data profil disimpan lokal (IndexedDB). Sinkron ke backend hanya berupa angka agregat anonim, tanpa identitas, selaras NFR-04 di PRD.

### 6.5 Level terprosedur (generator) dan jaminan solvability

- **Mengapa:** level hardcoded (18 level) tidak cukup untuk adaptasi dan latihan ulang; generator memberi variasi tak terbatas dalam batas kesulitan.
- **Syarat wajib:** setiap level hasil generator **harus bisa diselesaikan** dan memiliki `optimal` yang diketahui. Perluas pendekatan [engine.check.ts](../web/src/game/engine.check.ts): generator membuat level lalu *solver* (BFS/DFS atas program blok) memverifikasi solvability dan menghitung `optimal`, atau generator membangun level *dari solusi* (mundur dari program yang sudah benar).
- **Kalibrasi:** jalankan solver untuk memperkirakan rating awal (jumlah blok optimal, kedalaman loop/kondisi), lalu perbaiki dengan data telemetri (rasio sukses nyata).

---

## 7. Dampak pada Arsitektur & Roadmap

### 7.1 Perubahan arsitektur (usulan)

| Area | Sekarang | Usulan |
| :--- | :--- | :--- |
| Mekanik | Satu mesin grid-robot di [engine.ts](../web/src/game/engine.ts) | Kontrak umum `ChallengeEngine` (`validate`, `run`, `score`) dengan beberapa implementasi: *GridAlgorithm* (ada), *PatternSequence*, *MathBalance* (timbangan/angka), *LogicSorter* (klasifikasi/kebenaran) |
| Level | Array hardcoded di [levels.ts](../web/src/game/levels.ts) | Skema data per level (JSON/TS) + metadata `skills`, `difficulty`, `branch`; sebagian dihasilkan generator |
| Adaptasi | Tidak ada | Modul baru `adaptive.ts` (Skill-Elo + guardrail) dan `generator.ts` (+ solver) |
| Petualangan | Peta topik sederhana di [App.tsx](../web/src/App.tsx) | Modul `adventure.ts`: dunia, node, status, *story beat*, kosmetik yang bisa dibuka |
| Penyimpanan | Progres level, antrean sinkron di [storage.ts](../web/src/game/storage.ts) | Tambah `PlayerSkillProfile` + migrasi `schemaVersion` |
| Backend | [main.rs](../server/src/main.rs) (belum dikompilasi) | Tetap opsional; tambah telemetri agregat anonim untuk kalibrasi kesulitan; kompilasi dan uji dahulu |
| Pengujian | `engine.check.ts` (solvability) | Tambah uji solvability generator, uji unit Elo/guardrail, uji runtime per mekanik |

> [!WARNING]
> Perubahan kontrak mesin akan menyentuh `engine.ts`, `levels.ts`, `engine.check.ts`, dan UI. Lakukan bertahap (adapter dulu, jangan menulis ulang sekaligus) supaya 18 level yang ada tetap lolos uji.

### 7.2 Roadmap bertahap

| Fase | Fokus | Keluaran |
| :--- | :--- | :--- |
| **0 — Keselarasan** | Putuskan label fase (F/A/B/C), kerangka skill tag, dan 6 dunia | Dokumen PRD v2; daftar `SkillTag`; peta kurikulum |
| **1 — Mekanik baru** | Prototipe 1 mekanik non-grid (mis. *MathBalance* atau *PatternSequence*) + `ChallengeEngine` | Dunia 2/3 playable; tetap lolos uji lama |
| **2 — Adaptif** | `adaptive.ts` + generator + solver; pengumpulan sinyal | Bank level bercabang (bridge/core/stretch); uji Elo |
| **3 — Petualangan & audio** | `adventure.ts`, peta dunia, boss, kosmetik, audio rekaman | Alur petualangan lengkap |
| **4 — Playtest & iterasi** | *Silent playtesting*, kalibrasi dengan telemetri | Revisi kesulitan; rilis MVP petualangan |

### 7.3 Risiko & mitigasi

| Risiko | Mitigasi |
| :--- | :--- |
| Adaptasi terasa "tidak adil" atau membuat anak merasa dihukum | Guardrail, ajukan pilihan (bukan paksa), jangan tampilkan angka rating |
| Level generator tidak solvable | Solver wajib sebelum level dipakai; uji otomatis |
| Beban konten (6 dunia × banyak level) | Mulai 1–2 dunia penuh; generator untuk variasi |
| Anak TK tetap bingung tanpa suara | Audio terekam, animasi demonstrasi, uji tanpa suara |
| Kompleksitas teknis naik | Adapter bertahap; pertahankan *offline-first* dan kesederhanaan |
| Privasi | Profil lokal, telemetri agregat anonim, audit zero-PII |

---

## 8. Pertanyaan Terbuka (butuh keputusan Anda)

1. **Cakupan konten awal:** mulai dari 2 dunia (Langkah + Irama yang sudah ada, plus Timbangan Awan) atau langsung semua 6?
2. **Label fase:** 3 label lama (`TK/SD1/SD2`) atau 4 fase mengikuti kurikulum (Fondasi, A, B, C)?
3. **Mekanik matematika pertama:** timbangan (kesetaraan) atau pola bilangan/lompat hitung?
4. **Audio:** direkam suara manusia, TTS pra-render, atau tetap Web Speech dulu?
5. **Cerita:** tema/maskot apa (robot saat ini, atau karakter baru)?
6. **Backend:** tetap opsional (statis di GitHub Pages) atau akan dihidupkan untuk telemetri kalibrasi?

---

## 9. Referensi

**Teori dan kerangka**
- Piaget, J. — tahap perkembangan kognitif.
- Vygotsky, L. — *Zone of Proximal Development*.
- Csíkszentmihályi, M. — *Flow*.
- Bruner, J. — representasi *enactive/iconic/symbolic* (dasar pendekatan *Concrete–Pictorial–Abstract*).
- Habgood, M. P. J. & Ainsworth, S. (2011). *Motivating Children to Learn Effectively: Exploring the Value of Intrinsic Integration in Educational Games.* Journal of the Learning Sciences.
- Shute, V. — *Stealth Assessment* dalam game dan lingkungan pembelajaran.
- Elo, A. — sistem rating; Corbett & Anderson (1995) — *Bayesian Knowledge Tracing*.
- Wilson, R. C. et al. (2019) — kajian tentang tingkat kesalahan optimal untuk pembelajaran ("85% rule") ⚠️ verifikasi detail sebelum dikutip.

**Panduan UX anak dan praktik**
- Nielsen Norman Group — *UX Design for Children (Ages 3–12)* dan artikel terkait (nngroup.com).
- Sweller, J. — *Cognitive Load Theory*.

**Kurikulum dan komunitas Indonesia**
- Kemendikdasmen — struktur Kurikulum Merdeka (Fase Fondasi, A, B, C) dan capaian pembelajaran Matematika/Informatika.
- Bebras Indonesia (bebras.or.id) — soal berpikir komputasional.

**Produk pembanding**
- Lightbot, codeSpark Academy, DragonBox, Prodigy Math, Kodable.

**Dokumen internal**
- [PRD v1.1](../prd_aplikasi_web_game_edukasi_berpikir_komputasional_v1_1.md) · [README](../README.md) · [engine.ts](../web/src/game/engine.ts) · [levels.ts](../web/src/game/levels.ts)

---

## 10. Keputusan Desain: Fokus Matematika, Logika & CT vs STEM Luas (Opsi A)

Setelah evaluasi lanjutan terhadap beban kognitif anak usia 4–12 tahun dan benchmark produk global, diputuskan untuk **tidak memasukkan label maupun konten STEM lintas-disiplin (khususnya Sains/IPA seperti rangkaian listrik)** sebagai pilar terpisah, dan menajamkan cakupan pada **Matematika, Logika, Berpikir Komputasional (CT), dan Problem Solving (Opsi A)**.

### Dasar Riset
1. **Cognitive Load Theory & *Mastery Learning*:** Fokus sempit & mendalam (*vertical depth*) menekan *extraneous load* dan *split-attention* pada anak TK–SD yang bermain mandiri, mempercepat pembentukan *schema*, dan membuat pengukuran *Skill-Elo* lebih akurat (tidak tercampur fakta sains).
2. **Prinsip Prasyarat (*Prerequisite Rule*):** Simulasi STEM multidisiplin paling efektif *setelah* fondasi matematika, logika, dan pemecahan masalah dikuasai.
3. **Benchmark Produk Anak Global:** Produk tersukses untuk TK–SD memilih fokus tajam — **ST Math** (matematika spasial visual), **DragonBox** (bilangan, aljabar, geometri), **Beast Academy** (matematika & problem solving), dan **Lightbot** (algoritma CT) — sementara **Brilliant.org** (STEM luas) menyasar remaja dan dewasa.
4. **Keselarasan 5 Elemen Matematika SD Kurikulum Merdeka:**
   - **Bilangan** → pencacahan, operasi hitung, dan **pecahan visual** (`fraction`).
   - **Aljabar** → kesetaraan timbangan (`=`), kotak misteri, dan **pola gambar/bilangan** (`balance`, `pattern`).
   - **Pengukuran** → **gelas ukur / takaran** (`measure`).
   - **Geometri** → bentuk, arah relatif, dan **koordinat grid** (`grid`).
   - **Analisis Data & Peluang** → **piktogram & diagram batang** (`chart`).

### Keputusan Arsitektur Terapan (6 Dunia, 4 Pilar)
- **4 Pilar Utama:** `Algoritma (CT)`, `Pola & Loop`, `Matematika` (Bilangan, Aljabar, Pecahan, Pengukuran), dan `Logika & Data` (Klasifikasi, `Jika/Selain itu`, Deduksi, Grafik).
- **6 Dunia Petualangan:** *Lembah Langkah*, *Hutan Irama*, *Timbangan Awan* (kini mencakup Timbangan + Pecahan + Pengukuran), *Gerbang Saring* (termasuk `Jika/Selain itu`), *Pulau Rakit* (termasuk `Paket A & B`), dan *Menara Detektif* (Debugging + Grafik Data + Deduksi).
- **Siklus Problem Solving:** Indikator 4 tahap (`Pahami → Susun → Uji → Perbaiki`) dan *stealth assessment* kebiasaan (*Uji Bertahap*, *Pantang Menyerah*, *Solusi Optimal*) tetap dipertahankan.

---

## 11. Riset Struktur Lintasan Belajar, Konsistensi Mekanik & Keterukuran

Setelah mengaudit versi sebelumnya, ditemukan 3 masalah struktural yang diperbaiki berdasarkan riset pedagogis dan desain level:

### 11.1 Aturan *"One Mechanic Per World"* (Konsistensi Mekanik)
- **Masalah sebelumnya:** Satu dunia mencampur beberapa tipe permainan berbeda (mis. Jembatan Pola + Robot di *Hutan Irama*; Timbangan + Pecahan + Gelas Ukur di *Timbangan Awan*; Sortir + Deduksi + Robot di *Gerbang Saring*).
- **Dasar Riset (*Cognitive Load Theory* & *Mechanic Consistency*):** Mencampur mekanik dalam satu dunia menimbulkan *extraneous cognitive load* dan *mechanic dilution* — anak harus terus belajar ulang aturan UI alih-alih memperdalam konsep. Memisahkan **1 dunia = tepat 1 mekanik murni** membuat seluruh memori kerja anak terfokus pada penguasaan konsep (*germane load*).

### 11.2 Urutan Lintasan Belajar (*Learning Trajectories*)
Urutan dunia dan level kini disusun ketat mengikuti dua kerangka perkembangan riset:
- **Clements & Sarama (*Early Math Learning Trajectories*):** *Pola (AB → ABC → Loncat → Pola Tumbuh)* → *Pencacahan & Kesetaraan (`=`)* → *Pecahan (Berbagi sama rata → Pecahan satuan → Senilai)* → *Pengukuran (Takaran tidak baku → Baku `ml` → Multi-langkah)* → *Analisis Data (Piktogram → Diagram batang → Selisih & Total)*.
- **CSTA K–5 (*Computational Thinking Progression*):** *Sequencing (Urutan)* → *Introductory Debugging* → *Loops (Perulangan)* → *Klasifikasi & Logika (`DAN/BUKAN`)* → *Functions (Dekomposisi Paket A & B) & Conditionals (`Jika/Selain Itu`)* → *Penalaran Deduktif*.

### 11.3 Struktur 3 Bagian × 10 Dunia Murni & *Kishōtenketsu*
Setiap dunia menerapkan alur 4 tahap **Kishōtenketsu** (`🌱 Ki` Kenalkan → `🛠️ Sho` Latih → `⚡ Ten` Variasi → `👑 Ketsu` Ujian Boss) dengan **kurva fase (`F ≤ A ≤ B ≤ C`) dan rating kesulitan yang monotonik ketat** (diverifikasi otomatis oleh unit test):

| Bagian | Tahap & Dunia | 1 Mekanik Murni | Prasyarat Disarankan | Cakupan Fase |
| :--- | :--- | :--- | :--- | :--- |
| **1. Fondasi** | Tahap 1 · Hutan Pola | Jembatan Pola | — | F → C (5 level) |
| **1. Fondasi** | Tahap 2 · Lembah Robot | Blok Robot Dasar (Urutan, Debug, Loop) | Hutan Pola | F → B (12 level) |
| **1. Fondasi** | Tahap 3 · Timbangan Awan | Timbangan Kesetaraan | Hutan Pola | F → C (6 level) |
| **2. Mat & Data** | Tahap 4 · Taman Pecahan | Pecahan Visual | Timbangan Awan | F → C (5 level) |
| **2. Mat & Data** | Tahap 5 · Gelas Takaran | Gelas Ukur | Timbangan Awan | F → C (5 level) |
| **2. Mat & Data** | Tahap 6 · Kebun Data | Grafik & Piktogram | Timbangan Awan | F → C (5 level) |
| **3. Logika Lanjut** | Tahap 7 · Gerbang Sortir | Penyortir Logika | Hutan Pola | F → C (5 level) |
| **3. Logika Lanjut** | Tahap 8 · Pulau Percabangan | Blok Kondisi (`Jika` & `Jika / Selain Itu`) | Lembah Robot | F → C (5 level) |
| **3. Logika Lanjut** | Tahap 9 · Pulau Fungsi | Blok Paket Fungsi (`Paket A & B`) | Pulau Percabangan | A → C (4 level) |
| **3. Logika Lanjut** | Tahap 10 · Menara Detektif | Detektif Deduksi | Gerbang Sortir | A → C (4 level) |

### 11.4 Keterukuran Penguasaan (*Mastery Measurement*) & Jumlah Kasus per Sesi
- **Tujuan Belajar Terukur (`objective`):** Setiap dari 56 level memiliki satu tujuan belajar eksplisit yang tampak pada layar bermain.
- **Jumlah Kasus per Sesi (berbasis rentang fokus TK–SD & *Mastery Learning* — benchmark Khan Academy Kids, Duolingo Math, ST Math):**
  - Mekanik respon cepat (*Jembatan Pola*, *Timbangan*, *Pecahan*, *Grafik Data*): **4 kasus (Fase F)**, **5 kasus (Fase A–B)**, **6 kasus (Fase C)** (~2–4 menit/sesi).
  - Mekanik multi-langkah (*Gelas Takaran*, *Gerbang Sortir*, *Detektif Deduksi*): **3 kasus (Fase F–A)**, **4 kasus (Fase B–C)** (~3–4 menit/sesi).
  - Mekanik pemrograman blok (*Robot Dasar*, *Percabangan*, *Fungsi*): **2 kasus (Fase F–A)**, **3 kasus (Fase B–C)** (~3–5 menit/sesi).
- **Variasi Segar Setiap Sesi Selesai:** Sesi pertama memuat kasus kurasi + variasi prosedural yang sesuai konsep; begitu sesi selesai dan pemain mengulang (*Soal Baru*) atau membuka ulang level tersebut, seluruh kasus di-generate ulang dengan variasi berbeda (tema, angka, tata letak, aturan) sehingga anak tidak bosan maupun menghafal jawaban.
- **Rubrik Penguasaan Dunia:** Dihitung otomatis dari persentase bintang dan kelulusan *Ketsu* (Boss): `Belum Mulai` → `Sedang Berlatih` → `Tuntas ✓` (≥70% level + Boss lulus) → `Dikuasai ★★★` (100% level + ≥85% bintang + Boss lulus).
- **Laporan Penguasaan Fase (`F/A/B/C`) & Kebiasaan Problem Solving:** Tersedia di modal *Laporan Penguasaan* tanpa mengumpulkan PII.

---

## Lampiran: Langkah selanjutnya yang disarankan

1. Jawab pertanyaan terbuka di §8.
2. Saya susun **PRD v2** (Mode Petualangan + adaptif) yang menurunkan dokumen ini menjadi kebutuhan dan kriteria terukur.
3. Prototipe kecil: `adaptive.ts` + satu mekanik matematika baru, diuji bersama 18 level yang ada.
