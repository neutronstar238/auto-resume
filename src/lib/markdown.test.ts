import { describe, expect, it } from "vitest";
import { noteToExperience, parseMarkdownNote } from "./markdown";

const raw = `---
id: local-ai-resume
type: project
title: Local AI Resume
org: Personal Lab
start: 2026-01
tags: [AI, Obsidian, Privacy]
metrics: [Cut drafting time by 70%]
technologies: [Tauri, React]
privacy_level: private
include: true
---
Built a local-first resume generator from Obsidian notes.`;

describe("markdown parser", () => {
  it("extracts YAML frontmatter and body", () => {
    const parsed = parseMarkdownNote(raw);

    expect(parsed.frontmatter.title).toBe("Local AI Resume");
    expect(parsed.frontmatter.tags).toEqual(["AI", "Obsidian", "Privacy"]);
    expect(parsed.body).toContain("local-first resume generator");
  });

  it("converts Obsidian notes into experience items", () => {
    const item = noteToExperience("Resume/Projects/local-ai-resume.md", raw);

    expect(item.id).toBe("local-ai-resume");
    expect(item.type).toBe("project");
    expect(item.privacy_level).toBe("private");
    expect(item.include).toBe(true);
    expect(item.technologies).toEqual(["Tauri", "React"]);
  });

  it("supports Obsidian-style block lists in frontmatter", () => {
    const item = noteToExperience(
      "Resume/Projects/block-list.md",
      `---
id: block-list
type: project
title: Block List Project
tags:
  - AI
  - Obsidian
metrics:
  - Cut drafting time by 70%
technologies:
  - Tauri
  - React
---
Built from frontmatter block lists.`
    );

    expect(item.tags).toEqual(["AI", "Obsidian"]);
    expect(item.metrics).toEqual(["Cut drafting time by 70%"]);
    expect(item.technologies).toEqual(["Tauri", "React"]);
  });
});
