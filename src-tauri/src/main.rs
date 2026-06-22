mod ai;
mod latex;
mod models;
mod storage;
mod vault;

use ai::generate_draft;
use latex::compile_resume_pdf;
use models::{
    AiPayloadPreview, ExperienceItem, Profile, ResumeConstraints, ResumeDraft, ResumeVersion,
    ScanResult,
};
use storage::{list_resume_versions, save_resume_version};
use tauri::AppHandle;
use tauri_plugin_dialog::DialogExt;

#[derive(Debug, thiserror::Error)]
enum AppError {
    #[error("{0}")]
    Message(String),
    #[error(transparent)]
    Anyhow(#[from] anyhow::Error),
}

impl serde::Serialize for AppError {
    fn serialize<S>(&self, serializer: S) -> Result<S::Ok, S::Error>
    where
        S: serde::Serializer,
    {
        serializer.serialize_str(&self.to_string())
    }
}

type AppResult<T> = Result<T, AppError>;

#[tauri::command]
fn select_vault(app: AppHandle) -> AppResult<String> {
    let selected = app
        .dialog()
        .file()
        .set_title("Select Obsidian vault")
        .blocking_pick_folder();

    selected
        .map(|path| path.to_string())
        .ok_or_else(|| AppError::Message("No vault selected".to_string()))
}

#[tauri::command]
fn scan_vault(vault_path: String) -> AppResult<ScanResult> {
    vault::scan_vault(&vault_path).map_err(AppError::Anyhow)
}

#[tauri::command]
fn parse_note(path: String, contents: String) -> AppResult<ExperienceItem> {
    Ok(vault::note_to_experience(&path, &contents))
}

#[tauri::command]
fn save_profile(app: AppHandle, profile: Profile) -> AppResult<Profile> {
    storage::save_profile(&app, &profile).map_err(AppError::Anyhow)?;
    Ok(profile)
}

#[tauri::command]
fn preview_ai_payload(
    target_role: String,
    job_description: Option<String>,
    profile: Profile,
    experiences: Vec<ExperienceItem>,
    constraints: ResumeConstraints,
) -> AiPayloadPreview {
    let selected: Vec<ExperienceItem> = experiences
        .into_iter()
        .filter(|item| item.include)
        .collect();
    let selected_experience: Vec<ExperienceItem> = selected
        .iter()
        .filter(|item| item.privacy_level != "private")
        .cloned()
        .collect();
    let redactions: Vec<String> = selected
        .iter()
        .filter(|item| item.privacy_level == "private")
        .map(|item| format!("{} ({})", item.title, item.evidence_path))
        .collect();

    AiPayloadPreview {
        target_role,
        job_description,
        profile,
        selected_experience,
        constraints,
        excluded_private_count: redactions.len(),
        redactions,
        requires_confirmation: true,
    }
}

#[tauri::command]
async fn generate_resume_draft(
    app: AppHandle,
    preview: AiPayloadPreview,
) -> AppResult<ResumeDraft> {
    generate_draft(&app, preview)
        .await
        .map_err(AppError::Anyhow)
}

#[tauri::command]
fn save_api_key(secret: String) -> AppResult<()> {
    ai::save_api_key(&secret).map_err(AppError::Anyhow)
}

#[tauri::command]
fn compile_pdf(
    app: AppHandle,
    profile: Profile,
    draft: ResumeDraft,
    template: String,
    target_role: String,
    language: String,
) -> AppResult<ResumeVersion> {
    let mut version = compile_resume_pdf(&app, profile, draft, template, target_role, language)
        .map_err(AppError::Anyhow)?;
    save_resume_version(&app, &version).map_err(AppError::Anyhow)?;
    if version.status == "failed" && version.pdf_path.is_none() {
        version.ai_payload_summary = "Saved TeX; PDF compiler unavailable or failed".to_string();
    }
    Ok(version)
}

#[tauri::command]
fn list_versions(app: AppHandle) -> AppResult<Vec<ResumeVersion>> {
    list_resume_versions(&app).map_err(AppError::Anyhow)
}

#[tauri::command]
fn open_version(app: AppHandle, version_id: String) -> AppResult<ResumeVersion> {
    storage::open_resume_version(&app, &version_id).map_err(AppError::Anyhow)
}

#[tauri::command]
fn export_version(app: AppHandle, version_id: String, destination: String) -> AppResult<String> {
    storage::export_resume_version(&app, &version_id, &destination).map_err(AppError::Anyhow)
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let app_handle = app.handle().clone();
            storage::init_database(&app_handle)?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            select_vault,
            scan_vault,
            parse_note,
            save_profile,
            preview_ai_payload,
            generate_resume_draft,
            save_api_key,
            compile_pdf,
            list_versions,
            open_version,
            export_version
        ])
        .run(tauri::generate_context!())
        .expect("error while running AutoResume");
}
