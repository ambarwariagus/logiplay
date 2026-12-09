# LogiPlay Server

Backend anonim (*zero-PII*) untuk LogiPlay. **Axum + Tokio + SQLx (SQLite)**.

> Status: sumber siap, **belum dikompilasi** di mesin ini (Rust/MSVC belum terpasang).

## Prasyarat (Windows)

1. **Rust** via [rustup](https://rustup.rs): `rustup-init.exe` → pilih *default host* MSVC.
2. **Visual Studio Build Tools** dengan workload **"Desktop development with C++"** (linker `link.exe` wajib untuk target MSVC).
   - Alternatif tanpa MSVC: `rustup toolchain install stable-gnu` + MinGW-w64.
3. Verifikasi: `cargo --version` dan `rustc --version`.

## Menjalankan

```bash
cd server
cargo run
# server: http://localhost:8080
```

Database SQLite dibuat otomatis (`logiplay.db`) dan skema diinisialisasi saat start.

Konfigurasi opsional (env):

- `DATABASE_URL` — default `sqlite:logiplay.db`
- `BIND_ADDR` — default `0.0.0.0:8080`
- `RUST_LOG` — default `logiplay_server=info,tower_http=info`

## Endpoint

| Method & Path | Body | Fungsi |
| :--- | :--- | :--- |
| `GET /health` | — | Health check |
| `POST /api/sessions` | `{ "avatar_id": "kucing" }` | Buat sesi anonim, balas `{ id, avatar_id }` |
| `GET /api/sessions/:id/progress` | — | Daftar progres level sesi |
| `PUT /api/sessions/:id/progress` | `{ "level_id": "t1-1", "stars": 3, "best_block_count": 3 }` | Upsert progres (stars di-clamp 1–3, best count = min) |
| `POST /api/telemetry` | `{ "session_id": "...", "level_id": "t1-1", "is_success": true, "block_count": 3, "hints_used": 0, "duration_ms": 12000 }` | Catat percobaan anonim |

## Contoh cURL

```bash
curl -X POST localhost:8080/api/sessions -H "content-type: application/json" -d '{"avatar_id":"kucing"}'
curl localhost:8080/api/sessions/<id>/progress
curl -X PUT localhost:8080/api/sessions/<id>/progress -H "content-type: application/json" -d '{"level_id":"t1-1","stars":3,"best_block_count":3}'
```

## Catatan

- Frontend tetap **offline-first** (IndexedDB) dan berjalan tanpa backend. Backend hanya untuk sinkron lintas perangkat + telemetri agregat.
- Belum ada autentikasi: id sesi (UUID) berperan sebagai kunci. Tambahkan Kode Ajaib 4-ikon (hash) bila perlu pemulihan lintas perangkat.
