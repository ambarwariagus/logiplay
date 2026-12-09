# LogiPlay — Game Edukasi Logika, Matematika & Berpikir Komputasional

**Mainkan langsung di browser:** [https://ambarwariagus.github.io/logiplay/](https://ambarwariagus.github.io/logiplay/)

LogiPlay adalah game edukasi berbasis web (PWA) untuk anak **TK hingga SD (usia 4–12 tahun)** yang melatih **Berpikir Komputasional (CT), Matematika, Logika & Data, serta Problem Solving** melalui mode petualangan terstruktur dan mode adaptif yang menyesuaikan kemampuan pemain secara otomatis.

- **100% gratis, tanpa iklan, tanpa login, zero-PII** (progres tersimpan lokal di perangkat).
- **Offline-first PWA** (IndexedDB + Service Worker) — tetap berjalan tanpa koneksi internet.
- **Responsif untuk Desktop, iPad (Landscape & Portrait), dan layar sentuh** dengan target sentuh besar dan ramah anak.

---

## Fokus Pembelajaran (4 Pilar · Kurikulum Merdeka Fase F – C)

LogiPlay dirancang berjenjang dari **Fase F (TK/Fondasi)**, **Fase A (SD 1–2)**, **Fase B (SD 3–4)**, hingga **Fase C (SD 5–6)** dengan alur progresi **Kishōtenketsu** (*Kenal → Latih → Variasi → Tantangan Boss*):

1. **Berpikir Komputasional (CT):** Urutan langkah, perulangan (*loop*), debugging, percabangan (*Jika* & *Jika / Selain Itu*), dan dekomposisi fungsi (*Paket A & Paket B*).
2. **Matematika (5 Elemen Kurikulum Merdeka):** Pola bilangan, kesetaraan & pra-aljabar timbangan, pecahan visual & senilai, pengukuran gelas takaran, serta analisis grafik data.
3. **Logika & Analisis Data:** Klasifikasi multi-atribut, logika `DAN / ATAU / BUKAN`, eliminasi deduksi detektif, serta membaca & menghitung diagram piktogram/batang.
4. **Problem Solving:** Kerangka berpikir 4 langkah (*Pahami → Susun → Uji → Perbaiki*) tanpa nyawa atau timer yang menghukum.

---

## Peta Petualangan (3 Bagian · 10 Dunia · 56 Level)

Setiap dunia memfokuskan **1 mekanik permainan murni** agar anak fokus pada konsep tanpa terbebani aturan baru di tengah jalan:

| Bagian | Dunia | Mekanik Permainan | Fase |
| --- | --- | --- | --- |
| **1. Fondasi Berpikir** | 🎵 Hutan Pola | Jembatan Pola (bentuk, warna, angka, tumbuh, ganda) | F → C |
| | 🧭 Lembah Robot | Blok Robot (urutan, debug awal, perulangan) | F → B |
| | ⚖️ Timbangan Awan | Timbangan Keseimbangan (benda konkret → pra-aljabar `📦`) | F → C |
| **2. Matematika & Data Terapan** | 🍕 Taman Pecahan | Pecahan Visual & Senilai (`1/2`, `1/4`, `3/4`, `?/8`) | F → C |
| | 🥛 Gelas Takaran | Gelas Ukur & Kombinasi Tambah/Kurang Takaran | F → C |
| | 📊 Kebun Data | Piktogram & Diagram Batang (maks, hitung, selisih, total) | F → C |
| **3. Logika & Algoritma Lanjut** | 🔮 Gerbang Sortir | Sortir Aturan Logika (bentuk, genap/ganjil, `DAN`/`BUKAN`) | F → C |
| | 🔀 Pulau Percabangan | Blok Robot `Jika` & `Jika / Selain Itu` (`if-else`) | F → C |
| | 🧩 Pulau Fungsi | Dekomposisi Modular `Paket A` & `Paket B` | A → C |
| | 🕵️ Markas Detektif | Deduksi & Eliminasi Petunjuk Logika | A → C |

### Mode Petualangan Adaptif & Variasi Soal
- **Petualangan Adaptif (Skill-Elo lokal):** Mengukur kemampuan per skill secara offline, merotasi seluruh jenis permainan agar tidak monoton/berulang, dan menaikkan atau menurunkan tingkat kesulitan secara otomatis sesuai performa pemain.
- **Tes Cepat Penempatan (4 langkah):** Menentukan titik awal kesulitan tanpa perlu menanyakan usia atau data pribadi.
- **Sesi Multi-Kasus & Soal Baru Otomatis:** Setiap level dunia terdiri dari 2–6 kasus bertahap; bermain ulang (*Soal Baru*) men-generate variasi soal prosedural yang berbeda namun tetap sekonsep.

---

## Fitur Ramah Anak

- **Editor Blok Visual Interaktif:** Warna kontras per kategori blok, *drag-and-drop* & tombol urut (`⬆`/`⬇`), mode **Langkah demi Langkah (`⏭`)**, serta sorotan blok yang gagal untuk melatih debugging.
- **Audio Terkendali:** Narasi suara bahasa Indonesia (`id-ID` Web Speech API) dan efek suara Web Audio sintetis yang langsung berhenti saat soal selesai, keluar ke peta, atau tab disembunyikan.
- **Petunjuk Atas Permintaan:** Tombol bantuan `💡` hanya menampilkan dan membacakan petunjuk ketika benar-benar diklik pemain (tidak mengganggu saat anak sedang berpikir).
- **Kustomisasi & Laporan Penguasaan:** Pilihan avatar, aksesori, 10 lencana pencapaian, serta ringkasan penguasaan per dunia dan per fase.

---

## Dokumen Riset & Spesifikasi

- [`logiplay-ct/docs/riset-desain-game-edukasi-tk-sd.md`](logiplay-ct/docs/riset-desain-game-edukasi-tk-sd.md) — Riset pedagogi TK–SD, kurikulum, desain UX anak, mode petualangan, dan sistem kesulitan adaptif.
- [`logiplay-ct/docs/prd_aplikasi_web_game_edukasi_berpikir_komputasional_v1_1.md`](logiplay-ct/docs/prd_aplikasi_web_game_edukasi_berpikir_komputasional_v1_1.md) — Dokumen PRD awal mesin berpikir komputasional.

---

## Struktur Proyek

```text
logiplay-ct/      Aplikasi Web PWA — Vite + React + TypeScript (offline-first, IndexedDB)
logiplay-ct/docs/ Dokumen riset kurikulum, pedagogi & spesifikasi game
.github/          Workflow GitHub Actions untuk build & deploy otomatis ke GitHub Pages
```

---

## Menjalankan Secara Lokal

Membutuhkan Node.js 20+ (disarankan Node.js 24, sesuai CI).

```bash
cd logiplay-ct
npm install
npm run dev        # http://localhost:5173
```

Build produksi & pratinjau lokal:

```bash
cd logiplay-ct
npm run build
npm run preview
```

Seluruh progres bermain, profil skill adaptif, bintang, lencana, dan pengaturan audio tersimpan lokal di browser (IndexedDB & `localStorage`) tanpa backend.

---

## Pengujian & Verifikasi

```bash
cd logiplay-ct
npm run check         # uji mesin blok CT, 56 level, generator prosedural, adaptif & sesi multi-kasus
npm run build         # typecheck TypeScript + build produksi Vite
npm run test:runtime  # uji E2E headless Chrome (seluruh mekanik + layout Desktop & iPad)
```

---

## Deploy GitHub Pages

Situs publik di [https://ambarwariagus.github.io/logiplay/](https://ambarwariagus.github.io/logiplay/) di-deploy otomatis melalui GitHub Actions (`.github/workflows/deploy.yml`) setiap kali ada push ke branch `main`:

1. Menjalankan `npm ci` di `logiplay-ct/`.
2. Menjalankan seluruh verifikasi mesin (`npm run check`).
3. Membangun bundel statis dengan `base: './'` (`npm run build`) dan memublikasikan `logiplay-ct/dist` ke GitHub Pages.

---

## Lisensi

Dirilis di bawah lisensi [MIT](LICENSE).
