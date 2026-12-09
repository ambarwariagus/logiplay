// Minimal anonymous, zero-PII backend for LogiPlay.
// Axum + SQLx (SQLite). Run: `cargo run` (see README for prerequisites).

use std::str::FromStr;

use axum::{
    extract::{Path, State},
    http::StatusCode,
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use serde::{Deserialize, Serialize};
use sqlx::{
    sqlite::{SqliteConnectOptions, SqlitePoolOptions},
    FromRow, SqlitePool,
};
use tower_http::{cors::CorsLayer, trace::TraceLayer};

#[derive(Clone)]
struct AppState {
    pool: SqlitePool,
}

#[derive(Debug)]
enum AppError {
    Db(sqlx::Error),
    NotFound,
}

impl From<sqlx::Error> for AppError {
    fn from(e: sqlx::Error) -> Self {
        AppError::Db(e)
    }
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let (status, msg) = match self {
            AppError::Db(e) => (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()),
            AppError::NotFound => (StatusCode::NOT_FOUND, "not found".to_string()),
        };
        (status, Json(serde_json::json!({ "error": msg }))).into_response()
    }
}

#[derive(Deserialize)]
struct CreateSession {
    avatar_id: String,
}

#[derive(Serialize)]
struct SessionOut {
    id: String,
    avatar_id: String,
}

#[derive(Deserialize)]
struct ProgressIn {
    level_id: String,
    stars: i64,
    best_block_count: Option<i64>,
}

#[derive(Serialize, FromRow)]
struct ProgressRow {
    level_id: String,
    stars: i64,
    best_block_count: Option<i64>,
}

#[derive(Deserialize)]
struct TelemetryIn {
    session_id: String,
    level_id: String,
    is_success: bool,
    block_count: i64,
    hints_used: Option<i64>,
    duration_ms: Option<i64>,
}

async fn health() -> &'static str {
    "ok"
}

async fn create_session(
    State(state): State<AppState>,
    Json(body): Json<CreateSession>,
) -> Result<Json<SessionOut>, AppError> {
    let id = uuid::Uuid::new_v4().to_string();
    sqlx::query("INSERT INTO player_sessions (id, avatar_id) VALUES (?, ?)")
        .bind(&id)
        .bind(&body.avatar_id)
        .execute(&state.pool)
        .await?;
    Ok(Json(SessionOut {
        id,
        avatar_id: body.avatar_id,
    }))
}

async fn get_progress(
    State(state): State<AppState>,
    Path(id): Path<String>,
) -> Result<Json<Vec<ProgressRow>>, AppError> {
    let rows = sqlx::query_as::<_, ProgressRow>(
        "SELECT level_id, stars, best_block_count FROM level_progress WHERE session_id = ?",
    )
    .bind(&id)
    .fetch_all(&state.pool)
    .await?;
    Ok(Json(rows))
}

async fn put_progress(
    State(state): State<AppState>,
    Path(id): Path<String>,
    Json(body): Json<ProgressIn>,
) -> Result<StatusCode, AppError> {
    let stars = body.stars.clamp(1, 3);
    sqlx::query(
        "INSERT INTO level_progress (session_id, level_id, stars, best_block_count)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(session_id, level_id) DO UPDATE SET
           stars = MAX(stars, excluded.stars),
           best_block_count = CASE
             WHEN best_block_count IS NULL THEN excluded.best_block_count
             WHEN excluded.best_block_count IS NULL THEN best_block_count
             ELSE MIN(best_block_count, excluded.best_block_count)
           END,
           completed_at = datetime('now')",
    )
    .bind(&id)
    .bind(&body.level_id)
    .bind(stars)
    .bind(body.best_block_count)
    .execute(&state.pool)
    .await?;
    Ok(StatusCode::NO_CONTENT)
}

async fn post_telemetry(
    State(state): State<AppState>,
    Json(body): Json<TelemetryIn>,
) -> Result<StatusCode, AppError> {
    sqlx::query(
        "INSERT INTO attempt_telemetry
           (session_id, level_id, is_success, block_count, hints_used, duration_ms)
         VALUES (?, ?, ?, ?, ?, ?)",
    )
    .bind(&body.session_id)
    .bind(&body.level_id)
    .bind(body.is_success as i64)
    .bind(body.block_count)
    .bind(body.hints_used.unwrap_or(0))
    .bind(body.duration_ms.unwrap_or(0))
    .execute(&state.pool)
    .await?;
    Ok(StatusCode::ACCEPTED)
}

async fn init_schema(pool: &SqlitePool) -> Result<(), sqlx::Error> {
    let statements = [
        "CREATE TABLE IF NOT EXISTS player_sessions (
            id TEXT PRIMARY KEY,
            avatar_id TEXT NOT NULL,
            magic_code_hash TEXT UNIQUE,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            last_active_at TEXT NOT NULL DEFAULT (datetime('now'))
        )",
        "CREATE TABLE IF NOT EXISTS level_progress (
            session_id TEXT NOT NULL REFERENCES player_sessions(id),
            level_id TEXT NOT NULL,
            stars INTEGER NOT NULL,
            best_block_count INTEGER,
            completed_at TEXT NOT NULL DEFAULT (datetime('now')),
            PRIMARY KEY (session_id, level_id)
        )",
        "CREATE TABLE IF NOT EXISTS attempt_telemetry (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id TEXT NOT NULL,
            level_id TEXT NOT NULL,
            is_success INTEGER NOT NULL,
            block_count INTEGER NOT NULL,
            hints_used INTEGER NOT NULL DEFAULT 0,
            duration_ms INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )",
    ];
    for sql in statements {
        sqlx::query(sql).execute(pool).await?;
    }
    Ok(())
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "logiplay_server=info,tower_http=info".into()),
        )
        .init();

    let db_url = std::env::var("DATABASE_URL").unwrap_or_else(|_| "sqlite:logiplay.db".to_string());
    let options = SqliteConnectOptions::from_str(&db_url)?
        .create_if_missing(true)
        .foreign_keys(true);
    let pool = SqlitePoolOptions::new()
        .max_connections(5)
        .connect_with(options)
        .await?;
    init_schema(&pool).await?;

    let state = AppState { pool };
    let app = Router::new()
        .route("/health", get(health))
        .route("/api/sessions", post(create_session))
        .route("/api/sessions/:id/progress", get(get_progress).put(put_progress))
        .route("/api/telemetry", post(post_telemetry))
        .layer(CorsLayer::permissive())
        .layer(TraceLayer::new_for_http())
        .with_state(state);

    let addr = std::env::var("BIND_ADDR").unwrap_or_else(|_| "0.0.0.0:8080".to_string());
    let listener = tokio::net::TcpListener::bind(&addr).await?;
    tracing::info!("LogiPlay server listening on {addr}");
    axum::serve(listener, app).await?;
    Ok(())
}
