import type { AiPayloadPreview, ResumeDraft, ResumeSection } from "../types";

export function createLocalDraft(preview: AiPayloadPreview): ResumeDraft {
  const grouped = new Map<string, ResumeSection>();

  for (const item of preview.selected_experience) {
    const sectionTitle = sectionTitleForType(item.type);
    const current =
      grouped.get(sectionTitle) ??
      ({
        id: sectionTitle.toLowerCase().replace(/\s+/g, "-"),
        title: sectionTitle,
        bullets: []
      } satisfies ResumeSection);

    const metric = item.metrics[0] ? `${item.metrics[0]}; ` : "";
    const tech = item.technologies.length > 0 ? ` using ${item.technologies.slice(0, 4).join(", ")}` : "";
    current.bullets.push({
      source_item_id: item.id,
      confidence: item.privacy_level === "public" ? "high" : "medium",
      text: `${item.title}${item.org ? ` at ${item.org}` : ""}: ${metric}${firstSentence(item.body)}${tech}.`
    });
    grouped.set(sectionTitle, current);
  }

  return {
    summary: `${preview.profile.headline}. Focused on ${preview.target_role}, with evidence selected from local Obsidian notes and private items excluded before AI use.`,
    sections: Array.from(grouped.values()),
    omitted_experience: preview.redactions,
    risk_notes:
      preview.excluded_private_count > 0
        ? ["Private Obsidian notes were excluded from the outbound AI payload."]
        : []
  };
}

function sectionTitleForType(type: string) {
  switch (type) {
    case "work":
      return "Experience";
    case "education":
      return "Education";
    case "skill":
      return "Skills";
    default:
      return "Projects";
  }
}

function firstSentence(value: string) {
  const sentence = value.split(/(?<=[.!?])\s+/)[0]?.trim();
  return sentence || value.slice(0, 160);
}
