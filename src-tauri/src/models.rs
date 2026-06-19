use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Profile {
    pub name: String,
    pub headline: String,
    pub email: String,
    pub phone: String,
    pub location: String,
    pub links: Vec<ProfileLink>,
    pub summary: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProfileLink {
    pub label: String,
    pub url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExperienceItem {
    pub id: String,
    #[serde(rename = "type")]
    pub item_type: String,
    pub title: String,
    pub org: Option<String>,
    pub role: Option<String>,
    pub start: Option<String>,
    pub end: Option<String>,
    pub tags: Vec<String>,
    pub metrics: Vec<String>,
    pub technologies: Vec<String>,
    pub privacy_level: String,
    pub include: bool,
    pub evidence_path: String,
    pub body: String,
    pub relevance_score: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ResumeConstraints {
    pub max_pages: u8,
    pub tone: String,
    pub language: String,
    pub template: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AiPayloadPreview {
    pub target_role: String,
    pub job_description: Option<String>,
    pub profile: Profile,
    pub selected_experience: Vec<ExperienceItem>,
    pub constraints: ResumeConstraints,
    pub excluded_private_count: usize,
    pub redactions: Vec<String>,
    pub requires_confirmation: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ResumeBullet {
    pub text: String,
    pub source_item_id: String,
    pub confidence: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ResumeSection {
    pub id: String,
    pub title: String,
    pub bullets: Vec<ResumeBullet>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ResumeDraft {
    pub summary: String,
    pub sections: Vec<ResumeSection>,
    pub omitted_experience: Vec<String>,
    pub risk_notes: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ResumeVersion {
    pub id: String,
    pub created_at: String,
    pub target_role: String,
    pub template: String,
    pub selected_experience_ids: Vec<String>,
    pub ai_payload_summary: String,
    pub resume_json_path: String,
    pub tex_path: String,
    pub pdf_path: Option<String>,
    pub compile_log_path: String,
    pub status: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ScanResult {
    pub vault_path: String,
    pub resume_folder: String,
    pub profile: Profile,
    pub experiences: Vec<ExperienceItem>,
    pub warnings: Vec<String>,
}
