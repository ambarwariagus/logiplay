# Product Requirements Document (PRD): Aplikasi Web Game Edukasi Berpikir Komputasional (TK & SD)

| Atribut | Detail |
| :--- | :--- |
| **Nama Proyek (Sementara)** | LogiPlay / KodeCilik Web *(dapat disesuaikan)* |
| **Versi Dokumen** | 1.1 — Revisi Mode Mandiri & Arsitektur Backend Rust |
| **Platform** | Aplikasi Web Responsif (Tablet, Desktop, Chromebook) — Mendukung PWA (*Offline-First*) |
| **Target Pengguna** | Anak usia TK (4–6 tahun) dan SD (7–12 tahun) |
| **Mode Penggunaan** | **100% Mandiri** (tanpa login, tanpa pendampingan orang tua/guru) |
| **Fokus Pedagogis** | Berpikir Komputasional (*Computational Thinking*) & Pemecahan Masalah (*Problem Solving*) |
| **Teknologi Backend** | **Rust** (Axum + Tokio + SQLx + PostgreSQL/SQLite) |

---

## 1. Ringkasan Eksekutif & Visi Produk

Aplikasi ini adalah platform game edukasi berbasis web yang dirancang agar anak usia 4–12 tahun dapat melatih kemampuan berpikir komputasional dan pemecahan masalah secara **mandiri sepenuhnya**. Tanpa memerlukan pendaftaran akun dewasa atau instruksi lisan dari orang tua, seluruh pengalaman belajar dipandu oleh antarmuka visual intuitif, narasi suara Bahasa Indonesia, dan sistem bantuan adaptif di dalam permainan.

### Masalah yang Diselesaikan
1. **Ketergantungan pada pendamping dewasa:** Sebagian besar aplikasi edukasi anak memerlukan akun orang tua, instruksi berbasis teks panjang, atau penjelasan lisan saat anak menemui jalan buntu.
2. **Kurva belajar yang tidak terstruktur:** Banyak mini-game logika mencampurkan konsep tanpa penjenjangan level yang jelas per topik keterampilan.
3. **Beban perangkat & server:** Instalasi aplikasi berat menghambat akses di perangkat sekolah/rumah, sementara server yang boros sumber daya menyulitkan keberlanjutan platform edukasi gratis atau berbiaya rendah.

### Tujuan Produk
* Menghadirkan pengalaman bermain berbasis web yang langsung dapat dimainkan dalam **kurang dari 2 klik** sejak halaman dibuka (*zero-friction entry*).
* Memecah latihan berpikir komputasional ke dalam **5 Topik Permainan Utama**, di mana setiap topik memiliki **kurva level bertahap** dari tingkat prabaca (TK) hingga strategi logika (SD kelas 6).
* Membangun backend ringan, cepat, dan aman menggunakan **Rust** untuk melayani definisi level, sinkronisasi progres anonim (*zero-PII*), serta pengumpulan telemetri keseimbangan level.

---

## 2. Segmentasi Pengguna & Adaptasi Mandiri

Karena anak mengakses aplikasi tanpa orang tua yang memilihkan kelas atau umur, sistem mengelompokkan tingkat kesulitan ke dalam **3 Fase Kognitif** di dalam setiap topik permainan:

| Fase | Rentang Usia | Karakteristik Pengguna | Adaptasi UI & Interaksi Mandiri |
| :--- | :--- | :--- | :--- |
| **Fase A: Eksplorator (TK)** | 4–6 tahun | Prabaca, rentang fokus pendek (5–10 menit), motorik halus berkembang. | 100% ikon visual tanpa teks wajib, tombol minimal $64 \times 64$ px, *tap-to-place* atau *drag* bermagnet kuat, narasi suara otomatis di setiap awal level. |
| **Fase B: Perakit (SD Kelas 1–3)** | 7–9 tahun | Mulai membaca kata/kalimat pendek, memahami sebab-akibat dan hitungan. | Blok visual bergambar dengan label angka/ikon (misal angka pada blok pengulangan), tombol ulangi audio, pengenalan *step-by-step playback*. |
| **Fase C: Arsitek (SD Kelas 4–6)** | 10–12 tahun | Mampu merencanakan beberapa langkah ke depan dan memahami syarat logis. | Blok bersarang (*nested loop*), blok kondisi (*jika-maka*), sub-rutin (fungsi sederhana), serta target efisiensi langkah untuk meraih 3 bintang. |

> **Penentuan Titik Mulai Tanpa Formulir:** Saat pertama kali bermain, anak langsung memilih **Avatar** lalu masuk ke **Peta Pulau**. Setiap topik dimulai dari Fase A, namun anak SD dapat langsung melompat ke gerbang Fase B atau Fase C dengan menyelesaikan **1 Level Tantangan Lompatan (*Skip Challenge*)** yang singkat.

---

## 3. Arsitektur Topik Permainan & Struktur Level

Permainan dibagi menjadi **5 Topik (Pulau Petualangan)** yang memetakan seluruh pilar Berpikir Komputasional dan *Debugging*. **Setiap topik memiliki 10 level terstruktur** (total 50 level penuh; 25–30 level untuk tahap MVP) dengan peningkatan kompleksitas mikro (*micro-scaffolding*).

### Ringkasan Peta Topik

| No | Topik Permainan | Nama Pulau | Pilar Kognitif Utama | Total Level |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **Urutan & Algoritma** | Pulau Langkah | Berpikir Algoritmik (*Sequencing*) | 10 Level |
| 2 | **Pola & Perulangan** | Pulau Irama | Pengenalan Pola (*Pattern Recognition & Loops*) | 10 Level |
| 3 | **Memecah Masalah** | Pulau Rakit | Dekomposisi (*Decomposition & Sub-tasks*) | 10 Level |
| 4 | **Saring & Kondisi** | Pulau Saring | Abstraksi & Logika Bersyarat (*Abstraction & If-Else*) | 10 Level |
| 5 | **Detektif Kode** | Pulau Bengkel | Evaluasi & *Debugging* | 10 Level |

---

### Topik 1: Urutan & Algoritma (*Pulau Langkah*)
**Tujuan Belajar:** Memahami bahwa komputer/karakter menjalankan instruksi satu per satu sesuai urutan yang tepat.
**Mekanik Inti:** Menyusun blok arah dan aksi untuk memandu karakter melewati papan grid menuju tujuan.

| Level | Fase | Konsep Baru yang Diperkenalkan | Deskripsi Tantangan Konkret | Syarat 3 Bintang |
| :--- | :--- | :--- | :--- | :--- |
| **1–2** | TK | Gerak lurus & tombol *Play* | Memandu robot melangkah 2–3 petak lurus ke kanan mengambil buah (panduan animasi tangan di Level 1). | Selesai tanpa rintangan terbentur. |
| **3–4** | TK | Belok arah & rintangan statis | Menghindari 1–2 batu di jalur berbentuk huruf L menggunakan panah atas/bawah/kiri/kanan. | Menggunakan jumlah blok tepat sesuai jalur terpendek. |
| **5–6** | SD 1–3 | Aksi tambahan (Lompat / Ambil) | Mengambil kunci terlebih dahulu sebelum membuka peti di ujung jalur berliku. | Urutan aksi dan gerak tepat tanpa langkah sia-sia. |
| **7–8** | SD 1–3 | Orientasi relatif karakter | Karakter menghadap arah tertentu; menggunakan blok *Maju*, *Putar Kiri*, *Putar Kanan*. | Selesai dalam batas blok optimal. |
| **9–10** | SD 4–6 | Optimasi rute multi-tujuan | Mengumpulkan 3 bintang energi yang tersebar di labirin dengan batasan slot blok ketat. | Menyelesaikan semua tujuan dalam $\le$ target blok minimum. |

---

### Topik 2: Pola & Perulangan (*Pulau Irama*)
**Tujuan Belajar:** Mengenali pola berulang untuk memprediksi kelanjutan urutan dan meringkas instruksi panjang menjadi efisien.
**Mekanik Inti:** Melengkapi jembatan pola dan membungkus blok berulang ke dalam blok *Ulangi (Loop)*.

| Level | Fase | Konsep Baru yang Diperkenalkan | Deskripsi Tantangan Konkret | Syarat 3 Bintang |
| :--- | :--- | :--- | :--- | :--- |
| **1–2** | TK | Pola berulang sederhana (AB-AB) | Menambal ubin jembatan yang hilang mengikuti pola warna/bentuk (misal: Merah–Biru–Merah–[?]). | Menjawab benar pada percobaan pertama/kedua. |
| **3–4** | TK | Pola 3 elemen (ABC-ABC / AAB) | Menyusun batu loncatan sungai berdasarkan pola bentuk dan suara irama. | Seluruh celah terisi tanpa kesalahan pola. |
| **5–6** | SD 1–3 | Pengenalan Blok *Ulangi ($N\times$)* | Jalur lurus panjang 6 petak dengan slot blok terbatas; anak memasukkan 1 blok *Maju* ke dalam blok *Ulangi 6x*. | Wajib memanfaatkan blok *Ulangi*. |
| **7–8** | SD 1–3 | Pola tangga / kombinasi dalam *Loop* | Pola jalur bertangga (*Maju, Naik* berulang 4 kali) untuk memanjat menara. | Menggunakan 1 blok *Loop* berisi 2 instruksi. |
| **9–10** | SD 4–6 | *Nested Loop* (Perulangan bersarang) | Mengumpulkan permata di papan persegi $4 \times 4$ menggunakan perulangan di dalam perulangan. | Solusi ringkas $\le 5$ blok total. |

---

### Topik 3: Memecah Masalah (*Pulau Rakit*)
**Tujuan Belajar:** Memecah masalah besar yang terlihat rumit menjadi bagian-bagian kecil yang mudah diselesaikan satu per satu.
**Mekanik Inti:** Perakitan bertahap dan pembuatan "Blok Paket" (fungsi/sub-rutin visual).

| Level | Fase | Konsep Baru yang Diperkenalkan | Deskripsi Tantangan Konkret | Syarat 3 Bintang |
| :--- | :--- | :--- | :--- | :--- |
| **1–2** | TK | Mengurutkan tahapan kegiatan | Merakit sandwich atau roket mainan dari 3 komponen besar secara berurutan (bawah $\rightarrow$ tengah $\rightarrow$ atas). | Urutan perakitan benar sejak awal. |
| **3–4** | TK | Memilah bagian dari bentuk utuh | Memilih kepingan bentuk geometri penyusun gambar rumah/kereta dari kumpulan potongan acak. | Semua sub-bagian terpasang tepat. |
| **5–6** | SD 1–3 | Misi multi-tahap terpisah | Membersihkan taman: Tahap 1 kumpulkan sampah, Tahap 2 siram bunga, Tahap 3 kembali ke rumah. | Menyelesaikan seluruh sub-misi berurutan. |
| **7–8** | SD 1–3 | Pengenalan Blok Fungsi (*Paket A*) | Membuat resep gerakan kecil (misal *Paket Lompat Parit*) lalu memanggilnya 3 kali di jalur utama. | Menggunakan *Paket A* minimal 2 kali. |
| **9–10** | SD 4–6 | Kombinasi 2 Fungsi (*Paket A* & *B*) | Menyelesaikan misi penyelamatan di peta besar dengan merancang 2 sub-rutin berbeda yang saling melengkapi. | Program utama bersih dan modular ($\le 6$ blok utama). |

---

### Topik 4: Saring & Kondisi (*Pulau Saring*)
**Tujuan Belajar:** Memisahkan informasi penting dari gangguan visual (*abstraksi*) dan mengambil keputusan berdasarkan kondisi (*percabangan logika*).
**Mekanik Inti:** Penyortiran atribut dan penggunaan blok kondisi *Jika... Maka...* (*If-Else*).

| Level | Fase | Konsep Baru yang Diperkenalkan | Deskripsi Tantangan Konkret | Syarat 3 Bintang |
| :--- | :--- | :--- | :--- | :--- |
| **1–2** | TK | Klasifikasi 1 atribut (Warna/Bentuk) | Memasukkan benda ke keranjang hanya berdasarkan bentuk (mengabaikan perbedaan warna sebagai pengalih). | Nol benda salah masuk keranjang. |
| **3–4** | TK | Saring gangguan (*Noise Filtering*) | Menemukan petunjuk jalur aman di peta yang penuh dekorasi/hewan lucu yang tidak relevan. | Fokus mengikuti aturan simbol target. |
| **5–6** | SD 1–3 | Logika *Jika... Maka...* (*If*) | Robot berjalan menyusuri jembatan; *Jika* bertemu genangan air, *Maka* melompat. | Menangani seluruh rintangan dinamis. |
| **7–8** | SD 1–3 | Logika *Jika... Maka... Selain itu...* (*If-Else*) | Mesin sortir paket otomatis: *Jika* paket biru geser kiri, *Selain itu* geser kanan. | Akurasi sortir 100% dalam satu skrip. |
| **9–10** | SD 4–6 | Kondisi majemuk (*DAN / ATAU*) + *Loop* | Robot penjelajah di peta acak: *Selama* belum sampai tujuan, *Jika* depan dinding *ATAU* lubang, belok kanan. | Satu program berhasil lolos pada 2 variasi peta acak. |

---

### Topik 5: Detektif Kode (*Pulau Bengkel*)
**Tujuan Belajar:** Mengamati jalannya program, menemukan letak kesalahan logika, dan memperbaikinya tanpa takut salah (*resilience & debugging*).
**Mekanik Inti:** Diberikan susunan blok yang **sudah terisi namun rusak/keliru**; anak diminta menjalankan simulasi, mengamati titik gagal, dan memperbaikinya.

| Level | Fase | Konsep Baru yang Diperkenalkan | Deskripsi Tantangan Konkret | Syarat 3 Bintang |
| :--- | :--- | :--- | :--- | :--- |
| **1–2** | TK | Menemukan 1 blok salah arah | Robot menabrak batu pada langkah ke-2; anak mengganti 1 blok panah yang salah. | Memperbaiki hanya blok yang salah tanpa menghapus semuanya. |
| **3–4** | TK | Menemukan 1 blok yang hilang/berlebih | Karakter berhenti tepat 1 petak sebelum tujuan atau melangkah terlalu jauh. | Menambah/menghapus tepat 1 blok. |
| **5–6** | SD 1–3 | *Debugging* urutan tertukar | Dua blok instruksi tertukar posisinya sehingga karakter mengambil peti sebelum kunci. | Menukar posisi blok dengan efisien. |
| **7–8** | SD 1–3 | *Debugging* angka pada *Loop* | Blok *Ulangi* salah hitung (kelebihan/kekurangan) atau ada blok yang salah masuk ke dalam *Loop*. | Memperbaiki struktur *Loop* dalam $\le 2$ percobaan. |
| **9–10** | SD 4–6 | *Debugging* gabungan (*Loop* + *If* + Fungsi) | Kode robot memiliki 2–3 kesalahan tersembunyi; anak didorong memakai tombol **Langkah per Langkah (*Step*)** untuk melacaknya. | Memperbaiki seluruh bug dengan perubahan minimal. |

---

### Aturan Progresi & Penguncian Level
* **Pembukaan Fleksibel:** Level 1 di semua 5 Topik terbuka sejak awal agar anak bebas memilih topik yang menarik perhatiannya (tidak memaksa linear dari Topik 1 ke 5).
* **Progresi Dalam Topik:** Menyelesaikan Level $N$ (minimal 1 bintang) otomatis membuka Level $N+1$.
* **Gerbang Fase (*Skip Challenge*):** Anak SD yang merasa Level 1–4 terlalu mudah dapat mengetuk ikon roket di gerbang Level 5 (SD Rendah) atau Level 9 (SD Tinggi) untuk langsung membuka fase tersebut setelah lulus 1 tantangan uji singkat.

---

## 4. Pengalaman Bermain Mandiri (*Self-Guided UX*)

Karena tidak ada orang tua di samping anak, aplikasi menggantikan peran pembimbing melalui empat mekanisme utama:

1. **Akses Tanpa Login (*Zero-Friction & Zero-PII*):**
   * Tidak ada halaman daftar, email, kata sandi, atau isian nama asli.
   * Saat pertama dibuka, anak memilih 1 dari 8 avatar karakter. Sistem otomatis membuat sesi perangkat anonim (`UUIDv4`) yang disimpan lokal di peramban dan disinkronkan ke backend Rust.
   * **Kode Ajaib (Opsional):** Jika anak ingin berpindah perangkat, profil dapat dipulihkan dengan memilih urutan **4 ikon gambar** (misal: *Kucing–Bintang–Apel–Roket*).
2. **Antarmuka Tanpa Kewajiban Membaca (*Zero-Reading UI*):**
   * Maskot pemandu bersuara Bahasa Indonesia yang hangat (durasi tiap klip audio singkat: 3–6 detik).
   * Tombol ikon *Speaker* besar selalu tersedia di sudut layar untuk mengulang instruksi suara.
   * **Onboarding Gestur:** Pada Level 1 tiap topik, tangan animasi mencontohkan cara menggeser blok dan menekan tombol *Play* tanpa pop-up teks penjelasan.
3. **Mesin Bantuan Otomatis (*Idle & Struggle Detection*):**
   * **Deteksi Diam (*Idle*):** Jika tidak ada sentuhan selama 12 detik, maskot menyapa lembut dengan suara dan mengedipkan area interaksi yang relevan.
   * **Bantuan Bertingkat saat Gagal:**
     * *Gagal ke-1:* Simulasi berhenti tepat di blok yang menyebabkan tabrakan/gagal sambil menyorot blok tersebut dengan warna kuning (membantu anak melacak kesalahan sendiri).
     * *Gagal ke-2:* Maskot memberikan petunjuk audio & visual arah umum.
     * *Gagal ke-3:* Sistem menawarkan tombol bantuan berkedip yang menampilkan bayangan posisi (*ghost slot*) untuk 1 langkah kunci.
4. **Lingkungan Aman (*Walled Garden*) & Pengingat Istirahat Alami:**
   * Nol iklan, nol tautan keluar yang bisa diklik anak, nol *chat*, dan nol *leaderboard* publik.
   * **Tanpa Sistem "Nyawa Habis":** Anak tidak pernah dihukum atau dipaksa menunggu saat melakukan kesalahan.
   * **Pengingat Istirahat Alami:** Setelah 20 menit bermain aktif, maskot tampak mengantuk dan mengajak anak melakukan peregangan singkat ("Ayo rentangkan tangan dulu!") sebelum menawarkan lanjut bermain atau berhenti.

---

## 5. Kebutuhan Fungsional & Lingkup MVP

### Kebutuhan Fungsional Inti
* **FR-01 — Manajemen Profil Anonim:** Pembuatan otomatis sesi perangkat, pemilihan avatar, serta generator/pemulihan **Kode Ajaib 4-Ikon** untuk sinkronisasi lintas perangkat.
* **FR-02 — Peta Pulau & Pemilih Level:** Navigasi visual 5 Topik beserta status bintang per level (0–3 bintang) dan gerbang *Skip Challenge*.
* **FR-03 — Kanvas Permainan & Mesin Blok Visual:** Area *drag-and-drop* / *tap-to-snap* blok, tombol **Jalankan (*Play*)**, **Langkah (*Step*)**, **Ulangi (*Reset*)**, dan penyorotan blok aktif (*active block highlighting*) saat simulasi berjalan.
* **FR-04 — Mesin Audio & Panduan Adaptif:** Pemutar narasi suara Bahasa Indonesia, efek suara positif, detektor *idle*, dan sistem petunjuk 3 tingkat.
* **FR-05 — Sinkronisasi *Offline-First*:** Progres disimpan langsung ke `IndexedDB` sehingga permainan tetap berjalan mulus saat internet putus, lalu disinkronkan diam-diam ke backend Rust saat kembali daring.
* **FR-06 — Sistem Penghargaan Intrinsik:** Pemberian 1–3 bintang per level dan koleksi stiker/aksesori avatar yang terbuka seiring pencapaian topik.

### Prioritas Lingkup MVP (MoSCoW)

| Prioritas | Fitur |
| :--- | :--- |
| **Must-Have (Wajib di MVP)** | Sesi anonim + pemilih avatar, 5 Topik dengan **masing-masing 5–6 level inti** (mencakup perwakilan TK, SD Rendah, dan SD Tinggi = 25–30 level), mesin blok visual (*move, turn, action, loop, if, debug*), audio narasi Bahasa Indonesia, sistem *idle & progressive hint*, penyimpanan lokal + sinkronisasi backend Rust. |
| **Should-Have (Fase 2)** | Melengkapi seluruh 50 level (10 level penuh di setiap 5 Topik), fitur *Step-by-Step Debugging*, Kode Ajaib 4-Ikon lintas perangkat, mode PWA *offline* penuh, koleksi stiker & kustomisasi avatar. |
| **Could-Have (Fase 3)** | Generator variasi peta acak untuk latihan ulang, paket topik tambahan (misal *Topik 6: Logika Data & Grafik*), dukungan dwibahasa (Indonesia–Inggris). |
| **Won't-Have (Di Luar Lingkup)** | Akun/login orang tua atau guru, dasbor analitik orang tua, fitur *chat*, *leaderboard* kompetitif, iklan pihak ketiga, pembelian dalam aplikasi (*IAP*). |

---

## 6. Kebutuhan Non-Fungsional (NFR)

* **NFR-01 — Ergonomi Sentuh & Aksesibilitas:** Target sentuh minimal $48 \times 48$ px (dan $64 \times 64$ px khusus elemen Fase TK). Pembedaan elemen menggunakan kombinasi warna + bentuk/ikon agar ramah buta warna.
* **NFR-02 — Performa Ringan:** *First Contentful Paint* $< 3$ detik pada jaringan 4G; aset grafis menggunakan SVG/WebP dan audio menggunakan MP3/OGG terkompresi dengan *preloading* per level.
* **NFR-03 — Kompatibilitas:** Responsif optimal pada orientasi lanskap (*landscape*) untuk tablet (iPad/Android), Chromebook, dan desktop pada Chrome, Safari, Edge, dan Firefox modern.
* **NFR-04 — Privasi *Zero-PII*:** Mematuhi UU PDP Indonesia dan prinsip COPPA. Backend tidak pernah menyimpan nama asli, email, nomor telepon, alamat IP mentah, maupun data geolokasi anak.
* **NFR-05 — Keandalan Backend:** API Rust mampu menangani lonjakan akses dengan latensi p95 $< 50$ ms untuk *endpoint* baca/simpan progres, serta dilengkapi *rate limiting* untuk melindungi server dari permintaan berlebih.

---

## 7. Arsitektur Teknis & Spesifikasi Backend Rust

### Arsitektur Sistem Tingkat Tinggi

```text
[ Peramban Anak (PWA / Offline-First) ]
  ├── UI & Peta Pulau (React / Vue + TypeScript)
  ├── Kanvas Game & Blok Visual (Phaser/PixiJS atau SVG Custom DnD)
  ├── Core Evaluator (Opsional: Crate Rust dikompilasi ke WebAssembly)
  └── Penyimpanan Lokal (IndexedDB + Sync Queue)
               │
               │ HTTPS (JSON / REST API)
               ▼
[ Backend Server (Rust - Single Binary) ]
  ├── Axum (HTTP Router & Handlers) + Tokio (Async Runtime)
  ├── Tower-HTTP (CORS, Compression, Rate Limit, Tracing)
  ├── Shared Core Validator (validasi skor/bintang & struktur level)
  └── SQLx (Compile-time Checked SQL)
               │
               ▼
[ Database: PostgreSQL (Produksi) / SQLite WAL (MVP Ringan) ]
```

### Keunggulan Strategis Menggunakan Rust
1. **Shared Logic via WebAssembly (Opsional):** Mesin eksekusi blok (*block interpreter* & *level validator*) dapat ditulis satu kali sebagai crate Rust murni (`ct-engine`), lalu dikompilasi ke **WASM** agar berjalan instan di peramban anak tanpa latensi jaringan, sekaligus dipakai di backend untuk pengujian otomatis seluruh 50 level.
2. **Efisiensi Infrastruktur:** Biner Rust membutuhkan memori sangat rendah (puluhan MB RAM), sehingga sangat ekonomis untuk dijalankan pada VPS kecil atau kontainer Docker.
3. **Keamanan & Stabilitas:** Pengecekan tipe ketat dan SQLx *compile-time verification* meminimalkan galat produksi pada penyimpanan progres anak.

### Skema Basis Data Inti (Anonim / Zero-PII)

| Tabel | Kolom Utama | Fungsi |
| :--- | :--- | :--- |
| `player_sessions` | `id (UUID PK)`, `avatar_id`, `magic_code_hash (UNIQUE, nullable)`, `created_at`, `last_active_at` | Identitas profil anonim tanpa data pribadi. |
| `topics` | `id (PK)`, `slug`, `title`, `pillar`, `order_index` | Master 5 topik permainan. |
| `levels` | `id (PK)`, `topic_id (FK)`, `level_number`, `phase (TK/SD1/SD2)`, `config_json (JSONB)`, `optimal_blocks`, `version` | Definisi data papan grid, rintangan, blok tersedia, dan kunci validasi tiap level. |
| `level_progress` | `session_id (FK)`, `level_id (FK)`, `stars (1..3)`, `best_block_count`, `completed_at` | Menyimpan pencapaian terbaik per level. |
| `attempt_telemetry` | `id (PK)`, `session_id (FK)`, `level_id (FK)`, `is_success`, `block_count`, `hints_used`, `duration_ms`, `created_at` | Data anonim untuk mengevaluasi level yang terlalu sulit atau membingungkan. |

### Spesifikasi Endpoint REST API MVP (Axum)

| Method & Path | Deskripsi |
| :--- | :--- |
| `POST /api/v1/sessions` | Membuat profil sesi anonim baru (input: `avatar_id`; output: `session_token` & `session_id`). |
| `POST /api/v1/sessions/magic-code` | Menghasilkan Kode Ajaib 4-Ikon untuk sesi aktif agar bisa dipindah ke perangkat lain. |
| `POST /api/v1/sessions/restore` | Memulihkan sesi menggunakan kombinasi 4-Ikon. |
| `GET /api/v1/topics` | Mengambil daftar 5 topik beserta ringkasan daftar level dan versinya (didukung *HTTP Caching / ETag*). |
| `GET /api/v1/levels/{id}` | Mengambil payload JSON lengkap untuk satu level tertentu. |
| `PUT /api/v1/progress/sync` | Menerima *batch* sinkronisasi progres & telemetri dari antrean lokal (*offline-first sync*). |

---

## 8. Metrik Keberhasilan (KPI) via Telemetri Anonim

Tanpa adanya akun orang tua atau kuesioner teks di dalam game, keberhasilan pedagogis dan kemudahan penggunaan diukur melalui **telemetri agregat anonim** yang dikumpulkan oleh backend Rust:

* **Tingkat Kelulusan Level (*Level Completion Rate*):** $\ge 80\%$ anak yang memulai sebuah level berhasil menyelesaikannya. Level dengan tingkat kelulusan $< 65\%$ otomatis ditandai untuk revisi kurva kesulitan.
* **Rasio Kemandirian (*Self-Recovery Rate*):** Persentase anak yang berhasil memperbaiki solusinya pada percobaan berikutnya setelah gagal (tanpa langsung keluar dari level) minimal $70\%$.
* **Indikator Kejelasan UI:** Rasio pemicuan bantuan otomatis akibat diam (*idle hint*) pada Level 1–2 di setiap topik di bawah $25\%$.
* **Retensi & Durasi Sehat:** Rata-rata durasi sesi bermain berada di rentang 10–20 menit, dengan tingkat kunjungan ulang mingguan (*returning anonymous devices*) $\ge 35\%$.

---

## 9. Peta Jalan Pengembangan (Roadmap 14 Minggu)

1. **Minggu 1–2 — Desain Level & Prototipe Kertas:** Finalisasi 25–30 skenario level MVP (5 topik $\times$ 5–6 level), pembuatan format JSON definisi level, naskah narasi suara Bahasa Indonesia, dan sketsa UI ramah anak.
2. **Minggu 3–5 — Fondasi Backend Rust & Core Engine:** Inisialisasi proyek Rust (`Axum + SQLx`), skema database, API sesi anonim & katalog level, serta mesin evaluator blok (TypeScript atau Rust-WASM).
3. **Minggu 6–9 — Pengembangan Frontend & Aset Audio/Visual:** Pembangunan Peta Pulau, kanvas game interaktif, mekanik *drag-and-drop* / *tap-to-snap*, sistem *idle-hint*, perekaman narasi suara, dan penyimpanan *offline-first* (`IndexedDB`).
4. **Minggu 10–12 — Uji Coba Mandiri (*Silent Playtesting*):** Observasi langsung 15–25 anak TK & SD bermain **tanpa dibantu/dijelaskan sama sekali** oleh peneliti untuk menemukan titik kebingungan ikon, ukuran tombol, atau lonjakan kesulitan level.
5. **Minggu 13–14 — Iterasi, Optimasi & Rilis MVP v1.0:** Penyesuaian level berbasis data telemetri uji coba, audit privasi *Zero-PII*, kompilasi biner produksi Rust dalam Docker, dan peluncuran publik.