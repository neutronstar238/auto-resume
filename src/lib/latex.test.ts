import { describe, expect, it } from "vitest";
import { sampleProfile } from "../data/sample";
import type { ResumeDraft } from "../types";
import { escapeLatex, estimateResumeLines, renderResumeLatex } from "./latex";

const draft: ResumeDraft = {
  summary: "Builds local-first AI products with privacy controls.",
  sections: [
    {
      id: "projects",
      title: "Projects",
      bullets: [
        {
          text: "Improved resume drafting by 70% using Tauri, React & SQLite.",
          source_item_id: "exp-1",
          confidence: "high"
        }
      ]
    }
  ],
  omitted_experience: [],
  risk_notes: []
};

describe("latex renderer", () => {
  it("escapes LaTeX special characters", () => {
    expect(escapeLatex("Tauri, React & SQLite_fts")).toBe("Tauri, React \\& SQLite\\_fts");
  });

  it("renders controlled LaTeX from structured draft data", () => {
    const tex = renderResumeLatex({ profile: sampleProfile, draft, template: "modern-teal" });

    expect(tex).toContain("\\definecolor{accent}{HTML}{0B6F6A}");
    expect(tex).toContain("Improved resume drafting by 70\\% using Tauri, React \\& SQLite.");
    expect(tex).toContain("\\section*{Projects}");
  });

  it("estimates line budget for one-page checks", () => {
    expect(estimateResumeLines(draft)).toBeLessThan(20);
  });
});
