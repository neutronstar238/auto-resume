use crate::models::{AiPayloadPreview, ResumeBullet, ResumeDraft, ResumeSection};
use anyhow::{Context, Result};
use keyring::Entry;
use reqwest::Client;
use serde::{Deserialize, Serialize};
use serde_json::json;
use tauri::AppHandle;

pub async fn generate_draft(_app: &AppHandle, preview: AiPayloadPreview) -> Result<ResumeDraft> {
    if let Some(config) = AiRuntimeConfig::from_sources() {
        match request_cloud_draft(&config, &preview).await {
            Ok(draft) => return Ok(draft),
            Err(error) => {
                let mut fallback = local_draft(preview);
                fallback.risk_notes.push(format!(
                    "Cloud AI failed; local deterministic draft used. {}",
                    error
                ));
                return Ok(fallback);
            }
        }
    }

    let mut fallback = local_draft(preview);
    fallback
        .risk_notes
        .push("No AI provider key configured; local deterministic draft used.".to_string());
    Ok(fallback)
}

pub fn save_api_key(secret: &str) -> Result<()> {
    let entry = Entry::new("AutoResume", "ai-provider")?;
    entry.set_password(secret)?;
    Ok(())
}

#[derive(Debug, Clone)]
struct AiRuntimeConfig {
    base_url: String,
    model: String,
    api_key: String,
}

#[derive(Debug, Deserialize)]
struct ChatCompletionResponse {
    choices: Vec<ChatChoice>,
}

#[derive(Debug, Deserialize)]
struct ChatChoice {
    message: ChatMessage,
}

#[derive(Debug, Deserialize)]
struct ChatMessage {
    content: String,
}

#[derive(Debug, Serialize)]
struct OutboundExperience<'a> {
    id: &'a str,
    #[serde(rename = "type")]
    item_type: &'a str,
    title: &'a str,
    org: Option<&'a str>,
    role: Option<&'a str>,
    start: Option<&'a str>,
    end: Option<&'a str>,
    tags: &'a [String],
    metrics: &'a [String],
    technologies: &'a [String],
    evidence_path: &'a str,
    body: &'a str,
}

impl AiRuntimeConfig {
    fn from_sources() -> Option<Self> {
        let api_key = std::env::var("AUTORESUME_AI_API_KEY").ok().or_else(|| {
            Entry::new("AutoResume", "ai-provider")
                .ok()?
                .get_password()
                .ok()
        })?;
        if api_key.trim().is_empty() {
            return None;
        }

        Some(Self {
            base_url: std::env::var("AUTORESUME_AI_BASE_URL")
                .unwrap_or_else(|_| "https://api.deepseek.com".to_string())
                .trim_end_matches('/')
                .to_string(),
            model: std::env::var("AUTORESUME_AI_MODEL")
                .unwrap_or_else(|_| "deepseek-v4-flash".to_string()),
            api_key,
        })
    }
}

async fn request_cloud_draft(
    config: &AiRuntimeConfig,
    preview: &AiPayloadPreview,
) -> Result<ResumeDraft> {
    let client = Client::new();
    let outbound_experience = preview
        .selected_experience
        .iter()
        .map(|item| OutboundExperience {
            id: &item.id,
            item_type: &item.item_type,
            title: &item.title,
            org: item.org.as_deref(),
            role: item.role.as_deref(),
            start: item.start.as_deref(),
            end: item.end.as_deref(),
            tags: &item.tags,
            metrics: &item.metrics,
            technologies: &item.technologies,
            evidence_path: &item.evidence_path,
            body: &item.body,
        })
        .collect::<Vec<_>>();

    let system = "You are a resume editor. Return only valid JSON matching this TypeScript shape: { summary: string, sections: Array<{ id: string, title: string, bullets: Array<{ text: string, source_item_id: string, confidence: 'high'|'medium'|'low' }> }>, omitted_experience: string[], risk_notes: string[] }. Keep the resume one page, ATS friendly, concise, evidence-based, and do not invent facts. Write the resume in the language requested by constraints.language.";
    let user = json!({
        "target_role": preview.target_role,
        "job_description": preview.job_description,
        "profile": preview.profile,
        "selected_experience": outbound_experience,
        "constraints": preview.constraints,
        "redactions": preview.redactions,
        "privacy_instruction": "Only the selected_experience array may be used. Redacted/private notes were excluded and must not be inferred."
    });

    let body = json!({
        "model": config.model,
        "messages": [
            { "role": "system", "content": system },
            { "role": "user", "content": user.to_string() }
        ],
        "temperature": 0.2,
        "response_format": { "type": "json_object" }
    });

    let response = client
        .post(format!("{}/chat/completions", config.base_url))
        .bearer_auth(&config.api_key)
        .json(&body)
        .send()
        .await
        .context("AI request failed")?
        .error_for_status()
        .context("AI provider returned an error status")?;

    let completion: ChatCompletionResponse = response
        .json()
        .await
        .context("invalid AI response envelope")?;
    let content = completion
        .choices
        .first()
        .context("AI response had no choices")?
        .message
        .content
        .trim()
        .to_string();

    serde_json::from_str::<ResumeDraft>(&content)
        .context("AI response was not valid ResumeDraft JSON")
}

fn local_draft(preview: AiPayloadPreview) -> ResumeDraft {
    let is_chinese = preview.constraints.language == "chinese";
    let mut projects = Vec::new();
    let mut experience = Vec::new();
    let mut education = Vec::new();

    for item in preview.selected_experience {
        let metric = item
            .metrics
            .first()
            .map(|metric| format!("{}; ", metric))
            .unwrap_or_default();
        let text = if is_chinese {
            format!(
                "{}{}：{}{}",
                item.title,
                item.org
                    .as_ref()
                    .map(|org| format!("，{}", org))
                    .unwrap_or_default(),
                metric,
                first_sentence(&item.body)
            )
        } else {
            format!(
                "{}{}: {}{}",
                item.title,
                item.org
                    .as_ref()
                    .map(|org| format!(" at {}", org))
                    .unwrap_or_default(),
                metric,
                first_sentence(&item.body)
            )
        };
        let bullet = ResumeBullet {
            text,
            source_item_id: item.id,
            confidence: if item.privacy_level == "public" {
                "high".to_string()
            } else {
                "medium".to_string()
            },
        };

        match item.item_type.as_str() {
            "work" => experience.push(bullet),
            "education" => education.push(bullet),
            _ => projects.push(bullet),
        }
    }

    let mut sections = Vec::new();
    if !experience.is_empty() {
        sections.push(section(
            "experience",
            if is_chinese { "工作经历" } else { "Experience" },
            experience,
        ));
    }
    if !projects.is_empty() {
        sections.push(section(
            "projects",
            if is_chinese { "项目经历" } else { "Projects" },
            projects,
        ));
    }
    if !education.is_empty() {
        sections.push(section(
            "education",
            if is_chinese { "教育经历" } else { "Education" },
            education,
        ));
    }

    ResumeDraft {
        summary: if is_chinese {
            format!(
                "{}。面向{}，基于已确认的本地 Obsidian 证据生成。",
                preview.profile.headline, preview.target_role
            )
        } else {
            format!(
                "{}. Tailored for {} using confirmed local Obsidian evidence.",
                preview.profile.headline, preview.target_role
            )
        },
        sections,
        omitted_experience: preview.redactions.clone(),
        risk_notes: if preview.excluded_private_count > 0 {
            vec![if is_chinese {
                "私密笔记已在 AI 生成前排除。".to_string()
            } else {
                "Private notes were excluded before AI generation.".to_string()
            }]
        } else {
            Vec::new()
        },
    }
}

fn section(id: &str, title: &str, bullets: Vec<ResumeBullet>) -> ResumeSection {
    ResumeSection {
        id: id.to_string(),
        title: title.to_string(),
        bullets,
    }
}

fn first_sentence(value: &str) -> String {
    value
        .split_terminator(['.', '!', '?'])
        .next()
        .unwrap_or(value)
        .trim()
        .to_string()
}
