import type { AiPayloadPreview, ResumeDraft, ResumeSection } from "../types";

export function createLocalDraft(preview: AiPayloadPreview): ResumeDraft {
  const grouped = new Map<string, ResumeSection>();
  const isChinese = preview.constraints.language === "chinese";

  for (const item of preview.selected_experience) {
    const sectionTitle = sectionTitleForType(item.type, preview.constraints.language);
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
      text: isChinese
        ? `${item.title}${item.org ? `，${item.org}` : ""}：${metric}${firstSentence(item.body)}${tech ? `，技术栈：${item.technologies.slice(0, 4).join("、")}` : ""}。`
        : `${item.title}${item.org ? ` at ${item.org}` : ""}: ${metric}${firstSentence(item.body)}${tech}.`
    });
    grouped.set(sectionTitle, current);
  }

  return {
    summary: isChinese
      ? `${preview.profile.headline}。面向${preview.target_role}，基于本地 Obsidian 证据筛选经历，并在 AI 使用前排除私密条目。`
      : `${preview.profile.headline}. Focused on ${preview.target_role}, with evidence selected from local Obsidian notes and private items excluded before AI use.`,
    sections: Array.from(grouped.values()),
    omitted_experience: preview.redactions,
    risk_notes:
      preview.excluded_private_count > 0
        ? [isChinese ? "私密 Obsidian 笔记已从外发 AI payload 中排除。" : "Private Obsidian notes were excluded from the outbound AI payload."]
        : []
  };
}

function sectionTitleForType(type: string, language: AiPayloadPreview["constraints"]["language"]) {
  const titles = {
    chinese: {
      experience: "工作经历",
      education: "教育经历",
      skills: "技能",
      projects: "项目经历"
    },
    english: {
      experience: "Experience",
      education: "Education",
      skills: "Skills",
      projects: "Projects"
    }
  }[language];

  switch (type) {
    case "work":
      return titles.experience;
    case "education":
      return titles.education;
    case "skill":
      return titles.skills;
    default:
      return titles.projects;
  }
}

function firstSentence(value: string) {
  const sentence = value.split(/(?<=[.!?])\s+/)[0]?.trim();
  return sentence || value.slice(0, 160);
}
