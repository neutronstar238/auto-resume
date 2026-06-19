import type { AiPayloadPreview, ExperienceItem, Profile, ResumeConstraints } from "../types";

export function filterOutboundExperience(items: ExperienceItem[]) {
  const selected = items.filter((item) => item.include);
  const allowed = selected.filter((item) => item.privacy_level !== "private");
  const excludedPrivate = selected.length - allowed.length;
  const redactions = selected
    .filter((item) => item.privacy_level === "private")
    .map((item) => `${item.title} (${item.evidence_path})`);

  return { allowed, excludedPrivate, redactions };
}

export function buildAiPayloadPreview(args: {
  targetRole: string;
  jobDescription?: string;
  profile: Profile;
  experiences: ExperienceItem[];
  constraints: ResumeConstraints;
}): AiPayloadPreview {
  const { allowed, excludedPrivate, redactions } = filterOutboundExperience(args.experiences);

  return {
    target_role: args.targetRole,
    job_description: args.jobDescription?.trim() || undefined,
    profile: args.profile,
    selected_experience: allowed,
    constraints: args.constraints,
    excluded_private_count: excludedPrivate,
    redactions,
    requires_confirmation: true
  };
}

export function summarizePayload(preview: AiPayloadPreview) {
  const count = preview.selected_experience.length;
  const privateText =
    preview.excluded_private_count === 0
      ? "no private notes excluded"
      : `${preview.excluded_private_count} private note${preview.excluded_private_count > 1 ? "s" : ""} excluded`;

  return `${count} outbound item${count === 1 ? "" : "s"}, ${privateText}`;
}
