# LogiPlay — Game Edukasi Berpikir Komputasional

Game web edukasi untuk anak TK & SD (4–12 tahun), **100% mandiri, tanpa login, zero-PII**. Melatih *computational thinking* lewat 5 topik pulau.

Lihat `prd_aplikasi_web_game_edukasi_berpikir_komputasional_v1_1.md` untuk spesifikasi lengkap.

## Struktur

```
web/     Frontend PWA — Vite + React + TypeScript (offline-first, IndexedDB)
server/  Backend opsional — Rust (Axum + SQLx + SQLite), anonim
```

## Menjalankan frontend

```bash
cd web
npm install
npm run dev        # http://localhost:5173
```

Build produksi (PWA + service worker):

```bash
npm run build
npm run preview
```

## Menjalankan backend (opsional)

Butuh Rust + linker C++ (lihat `server/README.md`). Frontend tetap jalan tanpa backend.

```bash
cd server
cargo run          # http://localhost:8080
```

Saat backend hidup, progres disinkronkan diam-diam (dev: `http://localhost:8080`). Bila mati/offline, progres tetap tersimpan lokal dan diantrekan untuk dikirim nanti.

## Verifikasi

```bash
cd web && node src/game/engine.check.ts   # uji mesin + semua level solvable
cd web && npm run build                    # typecheck + build
cd web && npm run test:runtime             # headless Chrome: main level 1 sampai sukses
```

## Cakupan MVP

- 5 topik × level inti (18 level): urutan, perulangan, fungsi, kondisi, debugging.
- Blok: maju, belok kiri/kanan, ulangi (N×, bersarang), jika (kondisi), paket fungsi A.
- UI ikon besar (≥64px), narasi suara `id-ID`, hint idle 12 dtk, 1–3 bintang.
- Progres offline IndexedDB + sinkron backend anonim.
- PWA: manifest, ikon, service worker cache-first.

## Deploy ke GitHub Pages (tanpa backend)

Arsitektur **tidak perlu diubah**: app adalah SPA statis tanpa router, dan backend opsional. Build sudah memakai `base: './'` sehingga jalan di `https://<user>.github.io/<repo>/` maupun root.

1. Push repo ke GitHub (branch `main`).
2. **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Workflow `.github/workflows/deploy.yml` build `web/` + deploy `web/dist` otomatis tiap push.

Tanpa `VITE_API_BASE`, sinkron backend **otomatis mati** (progres lokal IndexedDB saja). Untuk mengaktifkan backend nanti, set env `VITE_API_BASE=https://api.contoh.com` saat build.

Uji build seolah di subpath GitHub Pages:

```bash
cd web && npm run build
cd web && PREFIX=EduGames node scripts/runtime-check.mjs
```

## Batasan yang disengaja

- Backend **belum dikompilasi** di repo ini (Rust belum terpasang). Lihat `server/README.md`.
- Blok drag-and-drop belum ada (tap-to-add). `if` tanpa `else`. Fungsi B belum dipakai level.
- Audio = Web Speech API, bukan aset rekaman.
