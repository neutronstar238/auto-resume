import { invoke } from "@tauri-apps/api/core";
import type {
  AiPayloadPreview,
  ExperienceItem,
  Profile,
  ResumeConstraints,
  ResumeDraft,
  ResumeVersion,
  ScanResult
} from "../types";
import { sampleExperience, sampleProfile, sampleVersions } from "../data/sample";
import { buildAiPayloadPreview } from "./privacy";
import { createLocalDraft } from "./draft";
import { noteToExperience } from "./markdown";

const hasTauri = () => typeof window !== "undefined" && Boolean(window.__TAURI_INTERNALS__);

export async function selectVault(): Promise<string> {
  if (hasTauri()) return invoke<string>("select_vault");
  return "C:\\Users\\You\\Documents\\ObsidianVault";
}

export async function scanVault(vaultPath: string): Promise<ScanResult> {
  if (hasTauri()) return invoke<ScanResult>("scan_vault", { vaultPath });
  return {
    vault_path: vaultPath,
    resume_folder: `${vaultPath}\\Resume`,
    profile: sampleProfile,
    experiences: sampleExperience,
    warnings: ["Web preview is using seeded local data. Run inside Tauri to scan a real vault."]
  };
}

export async function parseNote(path: string, contents: string): Promise<ExperienceItem> {
  if (hasTauri()) return invoke<ExperienceItem>("parse_note", { path, contents });
  return noteToExperience(path, contents);
}

export async function saveProfile(profile: Profile): Promise<Profile> {
  if (hasTauri()) return invoke<Profile>("save_profile", { profile });
  return profile;
}

export async function previewAiPayload(args: {
  targetRole: string;
  jobDescription?: string;
  profile: Profile;
  experiences: ExperienceItem[];
  constraints: ResumeConstraints;
}): Promise<AiPayloadPreview> {
  if (hasTauri()) {
    return invoke<AiPayloadPreview>("preview_ai_payload", {
      targetRole: args.targetRole,
      jobDescription: args.jobDescription,
      profile: args.profile,
      experiences: args.experiences,
      constraints: args.constraints
    });
  }
  return buildAiPayloadPreview(args);
}

export async function generateResumeDraft(preview: AiPayloadPreview): Promise<ResumeDraft> {
  if (hasTauri()) return invoke<ResumeDraft>("generate_resume_draft", { preview });
  return createLocalDraft(preview);
}

export async function saveApiKey(secret: string): Promise<void> {
  if (hasTauri()) return invoke<void>("save_api_key", { secret });
}

export async function compilePdf(args: {
  profile: Profile;
  draft: ResumeDraft;
  template: string;
  targetRole: string;
  language: ResumeConstraints["language"];
}): Promise<ResumeVersion> {
  if (hasTauri()) return invoke<ResumeVersion>("compile_pdf", args);
  return {
    id: `web-${Date.now()}`,
    created_at: new Date().toISOString(),
    target_role: args.targetRole,
    template: args.template as ResumeVersion["template"],
    selected_experience_ids: args.draft.sections.flatMap((section) =>
      section.bullets.map((bullet) => bullet.source_item_id)
    ),
    ai_payload_summary: "Web preview draft compiled to LaTeX preview only",
    resume_json_path: "%APPDATA%/AutoResume/web/resume.json",
    tex_path: "%APPDATA%/AutoResume/web/resume.tex",
    pdf_path: undefined,
    compile_log_path: "%APPDATA%/AutoResume/web/compile.log",
    status: "draft"
  };
}

export async function listVersions(): Promise<ResumeVersion[]> {
  if (hasTauri()) return invoke<ResumeVersion[]>("list_versions");
  return sampleVersions;
}

export async function openVersion(versionId: string): Promise<ResumeVersion> {
  if (hasTauri()) return invoke<ResumeVersion>("open_version", { versionId });
  const version = sampleVersions.find((item) => item.id === versionId);
  if (!version) throw new Error(`Version not found: ${versionId}`);
  return version;
}

export async function exportVersion(versionId: string, destination: string): Promise<string> {
  if (hasTauri()) return invoke<string>("export_version", { versionId, destination });
  return `${destination}\\${versionId}.pdf`;
}
