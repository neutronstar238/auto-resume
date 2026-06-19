use crate::models::{Profile, ResumeVersion};
use anyhow::{Context, Result};
use rusqlite::{params, Connection};
use std::fs;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

pub fn init_database(app: &AppHandle) -> Result<()> {
    let conn = connection(app)?;
    conn.execute_batch(
        r#"
        CREATE TABLE IF NOT EXISTS resume_versions (
            id TEXT PRIMARY KEY,
            created_at TEXT NOT NULL,
            target_role TEXT NOT NULL,
            template TEXT NOT NULL,
            selected_experience_ids TEXT NOT NULL,
            ai_payload_summary TEXT NOT NULL,
            resume_json_path TEXT NOT NULL,
            tex_path TEXT NOT NULL,
            pdf_path TEXT,
            compile_log_path TEXT NOT NULL,
            status TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS profile (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            payload TEXT NOT NULL
        );
        CREATE VIRTUAL TABLE IF NOT EXISTS experience_fts USING fts5(
            title,
            body,
            tags,
            evidence_path
        );
        "#,
    )?;
    Ok(())
}

pub fn save_profile(app: &AppHandle, profile: &Profile) -> Result<()> {
    let conn = connection(app)?;
    conn.execute(
        "INSERT INTO profile (id, payload) VALUES (1, ?1)
         ON CONFLICT(id) DO UPDATE SET payload = excluded.payload",
        params![serde_json::to_string(profile)?],
    )?;
    Ok(())
}

pub fn save_resume_version(app: &AppHandle, version: &ResumeVersion) -> Result<()> {
    let conn = connection(app)?;
    conn.execute(
        r#"
        INSERT INTO resume_versions (
            id, created_at, target_role, template, selected_experience_ids,
            ai_payload_summary, resume_json_path, tex_path, pdf_path, compile_log_path, status
        )
        VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
        ON CONFLICT(id) DO UPDATE SET
            created_at = excluded.created_at,
            target_role = excluded.target_role,
            template = excluded.template,
            selected_experience_ids = excluded.selected_experience_ids,
            ai_payload_summary = excluded.ai_payload_summary,
            resume_json_path = excluded.resume_json_path,
            tex_path = excluded.tex_path,
            pdf_path = excluded.pdf_path,
            compile_log_path = excluded.compile_log_path,
            status = excluded.status
        "#,
        params![
            version.id,
            version.created_at,
            version.target_role,
            version.template,
            serde_json::to_string(&version.selected_experience_ids)?,
            version.ai_payload_summary,
            version.resume_json_path,
            version.tex_path,
            version.pdf_path,
            version.compile_log_path,
            version.status
        ],
    )?;
    Ok(())
}

pub fn list_resume_versions(app: &AppHandle) -> Result<Vec<ResumeVersion>> {
    let conn = connection(app)?;
    let mut stmt = conn.prepare(
        r#"
        SELECT id, created_at, target_role, template, selected_experience_ids,
               ai_payload_summary, resume_json_path, tex_path, pdf_path, compile_log_path, status
        FROM resume_versions
        ORDER BY created_at DESC
        "#,
    )?;

    let rows = stmt.query_map([], row_to_version)?;
    rows.collect::<Result<Vec<_>, _>>().map_err(Into::into)
}

pub fn open_resume_version(app: &AppHandle, version_id: &str) -> Result<ResumeVersion> {
    let conn = connection(app)?;
    conn.query_row(
        r#"
        SELECT id, created_at, target_role, template, selected_experience_ids,
               ai_payload_summary, resume_json_path, tex_path, pdf_path, compile_log_path, status
        FROM resume_versions
        WHERE id = ?1
        "#,
        params![version_id],
        row_to_version,
    )
    .map_err(Into::into)
}

pub fn export_resume_version(
    app: &AppHandle,
    version_id: &str,
    destination: &str,
) -> Result<String> {
    let version = open_resume_version(app, version_id)?;
    let source = version
        .pdf_path
        .as_ref()
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from(version.tex_path));
    let source_name = source
        .file_name()
        .context("version artifact has no filename")?;
    let destination_path = PathBuf::from(destination).join(source_name);
    fs::copy(&source, &destination_path)?;
    Ok(destination_path.to_string_lossy().to_string())
}

fn row_to_version(row: &rusqlite::Row<'_>) -> rusqlite::Result<ResumeVersion> {
    let ids: String = row.get(4)?;
    Ok(ResumeVersion {
        id: row.get(0)?,
        created_at: row.get(1)?,
        target_role: row.get(2)?,
        template: row.get(3)?,
        selected_experience_ids: serde_json::from_str(&ids).unwrap_or_default(),
        ai_payload_summary: row.get(5)?,
        resume_json_path: row.get(6)?,
        tex_path: row.get(7)?,
        pdf_path: row.get(8)?,
        compile_log_path: row.get(9)?,
        status: row.get(10)?,
    })
}

fn connection(app: &AppHandle) -> Result<Connection> {
    let dir = app
        .path()
        .app_data_dir()
        .context("app data dir unavailable")?;
    fs::create_dir_all(&dir)?;
    Ok(Connection::open(dir.join("autoresume.sqlite3"))?)
}
