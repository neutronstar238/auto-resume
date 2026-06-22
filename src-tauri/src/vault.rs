use crate::models::{ExperienceItem, Profile, ProfileLink, ScanResult};
use anyhow::{Context, Result};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use walkdir::WalkDir;

pub fn scan_vault(vault_path: &str) -> Result<ScanResult> {
    let vault = PathBuf::from(vault_path);
    let resume_folder = vault.join("Resume");
    let mut warnings = Vec::new();

    if !resume_folder.exists() {
        create_resume_templates(&resume_folder)?;
        warnings.push("Resume folder did not exist; starter templates were created.".to_string());
    }

    let profile_path = resume_folder.join("Profile.md");
    let profile = if profile_path.exists() {
        let raw = fs::read_to_string(&profile_path).context("failed to read Profile.md")?;
        note_to_profile(&raw)
    } else {
        default_profile()
    };

    let mut experiences = Vec::new();
    for entry in WalkDir::new(&resume_folder)
        .into_iter()
        .filter_map(Result::ok)
        .filter(|entry| entry.path().extension().and_then(|ext| ext.to_str()) == Some("md"))
    {
        let path = entry.path();
        if path.file_name().and_then(|name| name.to_str()) == Some("Profile.md") {
            continue;
        }
        let raw = fs::read_to_string(path)
            .with_context(|| format!("failed to read {}", path.display()))?;
        let relative = path
            .strip_prefix(&vault)
            .unwrap_or(path)
            .to_string_lossy()
            .replace('/', "\\");
        experiences.push(note_to_experience(&relative, &raw));
    }

    Ok(ScanResult {
        vault_path: vault.to_string_lossy().to_string(),
        resume_folder: resume_folder.to_string_lossy().to_string(),
        profile,
        experiences,
        warnings,
    })
}

pub fn note_to_experience(path: &str, raw: &str) -> ExperienceItem {
    let (frontmatter, body) = parse_markdown(raw);
    let title = string_field(&frontmatter, "title").unwrap_or_else(|| {
        Path::new(path)
            .file_stem()
            .and_then(|stem| stem.to_str())
            .unwrap_or("Untitled")
            .to_string()
    });

    ExperienceItem {
        id: string_field(&frontmatter, "id").unwrap_or_else(|| slug_from_path(path)),
        item_type: string_field(&frontmatter, "type").unwrap_or_else(|| "custom".to_string()),
        title,
        org: string_field(&frontmatter, "org"),
        role: string_field(&frontmatter, "role"),
        start: string_field(&frontmatter, "start"),
        end: string_field(&frontmatter, "end"),
        tags: list_field(&frontmatter, "tags"),
        metrics: list_field(&frontmatter, "metrics"),
        technologies: list_field(&frontmatter, "technologies"),
        privacy_level: string_field(&frontmatter, "privacy_level")
            .unwrap_or_else(|| "sensitive".to_string()),
        include: bool_field(&frontmatter, "include").unwrap_or(true),
        evidence_path: path.to_string(),
        body,
        relevance_score: None,
    }
}

pub fn note_to_profile(raw: &str) -> Profile {
    let (frontmatter, body) = parse_markdown(raw);
    Profile {
        name: string_field(&frontmatter, "name").unwrap_or_else(|| "Unnamed".to_string()),
        headline: string_field(&frontmatter, "headline").unwrap_or_default(),
        email: string_field(&frontmatter, "email").unwrap_or_default(),
        phone: string_field(&frontmatter, "phone").unwrap_or_default(),
        location: string_field(&frontmatter, "location").unwrap_or_default(),
        links: list_field(&frontmatter, "links")
            .into_iter()
            .map(|link| ProfileLink {
                label: link.clone(),
                url: link,
            })
            .collect(),
        summary: if body.is_empty() {
            string_field(&frontmatter, "summary").unwrap_or_default()
        } else {
            body
        },
    }
}

fn create_resume_templates(resume_folder: &Path) -> Result<()> {
    fs::create_dir_all(resume_folder.join("Projects"))?;
    fs::create_dir_all(resume_folder.join("Work"))?;
    fs::create_dir_all(resume_folder.join("Education"))?;
    fs::create_dir_all(resume_folder.join("Skills"))?;

    let profile = r#"---
name: Your Name
headline: AI Product Engineer
email: you@example.com
phone: "+1 555 0100"
location: City, Country
links: [GitHub, Portfolio]
---
Write a concise professional summary here.
"#;

    let project = r#"---
id: project-example
type: project
title: Example Project
org: Personal Lab
role: Builder
start: 2026-01
end: 2026-06
tags: [AI, Obsidian, Resume]
metrics: [Improved drafting speed by 70%]
technologies: [Tauri, React, SQLite]
privacy_level: public
include: true
---
Describe the project outcome, your ownership, and evidence-backed impact.
"#;

    fs::write(resume_folder.join("Profile.md"), profile)?;
    fs::write(
        resume_folder.join("Projects").join("example-project.md"),
        project,
    )?;
    Ok(())
}

fn default_profile() -> Profile {
    Profile {
        name: "Unnamed".to_string(),
        headline: String::new(),
        email: String::new(),
        phone: String::new(),
        location: String::new(),
        links: Vec::new(),
        summary: String::new(),
    }
}

fn parse_markdown(raw: &str) -> (HashMap<String, String>, String) {
    let normalized = raw.replace("\r\n", "\n");
    if !normalized.starts_with("---\n") {
        return (HashMap::new(), normalized.trim().to_string());
    }

    let Some(end) = normalized[4..].find("\n---") else {
        return (HashMap::new(), normalized.trim().to_string());
    };
    let yaml = &normalized[4..4 + end];
    let body_start = 4 + end + "\n---".len();
    let body = normalized[body_start..]
        .trim_start_matches('\n')
        .trim()
        .to_string();
    (parse_yaml(yaml), body)
}

fn parse_yaml(raw: &str) -> HashMap<String, String> {
    let mut fields = HashMap::new();
    let mut current_list_key: Option<String> = None;
    for line in raw.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() || trimmed.starts_with('#') {
            continue;
        }

        if let Some(key) = &current_list_key {
            if let Some(item) = trimmed.strip_prefix("- ") {
                let cleaned = clean_yaml_scalar(item);
                fields
                    .entry(key.clone())
                    .and_modify(|value| append_inline_list_item(value, &cleaned));
                continue;
            }
        }

        if let Some((key, value)) = trimmed.split_once(':') {
            let key = key.trim().to_string();
            let value = clean_yaml_scalar(value);
            if value.is_empty() {
                fields.insert(key.clone(), "[]".to_string());
                current_list_key = Some(key);
            } else {
                fields.insert(key, value);
                current_list_key = None;
            }
        } else {
            current_list_key = None;
        }
    }
    fields
}

fn clean_yaml_scalar(value: &str) -> String {
    value
        .trim()
        .trim_matches('"')
        .trim_matches('\'')
        .to_string()
}

fn append_inline_list_item(value: &mut String, item: &str) {
    if value == "[]" {
        *value = format!("[{}]", item);
    } else if value.starts_with('[') && value.ends_with(']') {
        value.pop();
        value.push_str(", ");
        value.push_str(item);
        value.push(']');
    }
}

fn string_field(fields: &HashMap<String, String>, key: &str) -> Option<String> {
    fields.get(key).filter(|value| !value.is_empty()).cloned()
}

fn bool_field(fields: &HashMap<String, String>, key: &str) -> Option<bool> {
    fields.get(key).and_then(|value| match value.as_str() {
        "true" => Some(true),
        "false" => Some(false),
        _ => None,
    })
}

fn list_field(fields: &HashMap<String, String>, key: &str) -> Vec<String> {
    let Some(value) = fields.get(key) else {
        return Vec::new();
    };
    let trimmed = value.trim();
    if trimmed.starts_with('[') && trimmed.ends_with(']') {
        return trimmed[1..trimmed.len() - 1]
            .split(',')
            .map(|part| part.trim().trim_matches('"').trim_matches('\'').to_string())
            .filter(|part| !part.is_empty())
            .collect();
    }
    vec![trimmed.to_string()]
}

fn slug_from_path(path: &str) -> String {
    path.to_lowercase()
        .chars()
        .map(|ch| if ch.is_ascii_alphanumeric() { ch } else { '-' })
        .collect::<String>()
        .trim_matches('-')
        .to_string()
}
