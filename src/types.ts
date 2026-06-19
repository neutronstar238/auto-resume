export type PrivacyLevel = "public" | "sensitive" | "private";

export type ExperienceType = "project" | "work" | "education" | "skill" | "award" | "custom";

export interface Profile {
  name: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  links: Array<{ label: string; url: string }>;
  summary: string;
}

export interface ExperienceItem {
  id: string;
  type: ExperienceType;
  title: string;
  org?: string;
  role?: string;
  start?: string;
  end?: string;
  tags: string[];
  metrics: string[];
  technologies: string[];
  privacy_level: PrivacyLevel;
  include: boolean;
  evidence_path: string;
  body: string;
  relevance_score?: number;
}

export interface AiProviderConfig {
  provider: "deepseek" | "openai-compatible" | "dashscope";
  base_url: string;
  model: string;
  api_key_saved: boolean;
}

export interface ResumeConstraints {
  max_pages: 1;
  tone: "concise" | "impact" | "academic";
  language: "english" | "chinese";
  template: ResumeTemplateId;
}

export type ResumeTemplateId = "ats-classic" | "modern-teal" | "research";

export interface AiPayloadPreview {
  target_role: string;
  job_description?: string;
  profile: Profile;
  selected_experience: ExperienceItem[];
  constraints: ResumeConstraints;
  excluded_private_count: number;
  redactions: string[];
  requires_confirmation: boolean;
}

export interface ResumeBullet {
  text: string;
  source_item_id: string;
  confidence: "high" | "medium" | "low";
}

export interface ResumeSection {
  id: string;
  title: string;
  bullets: ResumeBullet[];
}

export interface ResumeDraft {
  summary: string;
  sections: ResumeSection[];
  omitted_experience: string[];
  risk_notes: string[];
}

export interface ResumeVersion {
  id: string;
  created_at: string;
  target_role: string;
  template: ResumeTemplateId;
  selected_experience_ids: string[];
  ai_payload_summary: string;
  resume_json_path: string;
  tex_path: string;
  pdf_path?: string;
  compile_log_path: string;
  status: "draft" | "compiled" | "failed";
}

export interface ScanResult {
  vault_path: string;
  resume_folder: string;
  profile: Profile;
  experiences: ExperienceItem[];
  warnings: string[];
}

export interface VaultGraphNode {
  id: string;
  label: string;
  type: ExperienceType;
  weight: number;
}

export interface VaultGraphEdge {
  source: string;
  target: string;
  label: string;
}
