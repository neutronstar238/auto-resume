import { describe, expect, it } from "vitest";
import { sampleExperience, sampleProfile } from "../data/sample";
import { buildAiPayloadPreview, filterOutboundExperience, summarizePayload } from "./privacy";

describe("privacy boundary", () => {
  it("excludes private selected notes from outbound AI payloads", () => {
    const result = filterOutboundExperience(sampleExperience);

    expect(result.allowed.map((item) => item.id)).not.toContain("exp-private-client");
    expect(result.excludedPrivate).toBe(1);
    expect(result.redactions[0]).toContain("Private Client Automation");
  });

  it("marks payload previews as requiring confirmation", () => {
    const preview = buildAiPayloadPreview({
      targetRole: "AI Product Engineer",
      profile: sampleProfile,
      experiences: sampleExperience,
      constraints: {
        max_pages: 1,
        tone: "impact",
        language: "english",
        template: "ats-classic"
      }
    });

    expect(preview.requires_confirmation).toBe(true);
    expect(preview.selected_experience).toHaveLength(3);
    expect(summarizePayload(preview)).toContain("1 private note excluded");
  });
});
