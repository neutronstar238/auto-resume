import type { AiProviderConfig, ExperienceItem, Profile, ResumeVersion } from "../types";

export const sampleProfile: Profile = {
  name: "林知远",
  headline: "AI Product Engineer",
  email: "zhiyuan@example.com",
  phone: "+86 138 0000 0000",
  location: "Shanghai, China",
  links: [
    { label: "GitHub", url: "github.com/zhiyuan" },
    { label: "Portfolio", url: "zhiyuan.dev" }
  ],
  summary:
    "Builds privacy-aware AI products that turn scattered notes, research, and project evidence into production-ready workflows."
};

export const sampleExperience: ExperienceItem[] = [
  {
    id: "exp-obsidian-resume",
    type: "project",
    title: "Obsidian Resume Intelligence",
    org: "Personal Lab",
    role: "Builder",
    start: "2026-03",
    end: "2026-06",
    tags: ["AI", "Obsidian", "Privacy", "Resume"],
    metrics: ["Indexed 120+ Markdown notes", "Cut resume drafting time by 70%"],
    technologies: ["Tauri", "React", "SQLite", "LaTeX"],
    privacy_level: "public",
    include: true,
    evidence_path: "Resume/Projects/obsidian-resume.md",
    body:
      "Designed a local-first resume generator that scans structured Obsidian notes, filters private data, previews AI payloads, and produces versioned one-page PDFs."
  },
  {
    id: "exp-ai-scientist",
    type: "work",
    title: "AI Scientist Workbench",
    org: "NStar Lab",
    role: "Full-stack Engineer",
    start: "2025-11",
    end: "2026-02",
    tags: ["LangGraph", "RAG", "Qwen", "Research"],
    metrics: ["Launched reviewer-facing demo", "Reduced report revision cycles by 45%"],
    technologies: ["FastAPI", "React", "DashScope", "PostgreSQL"],
    privacy_level: "sensitive",
    include: true,
    evidence_path: "Resume/Work/ai-scientist.md",
    body:
      "Built an AI research planning workflow with evidence cards, hypothesis tracking, reviewer risk checks, and controlled model-provider behavior."
  },
  {
    id: "exp-private-client",
    type: "project",
    title: "Private Client Automation",
    org: "Confidential",
    role: "Consultant",
    start: "2025-07",
    end: "2025-09",
    tags: ["Automation", "Internal Data"],
    metrics: ["Contains NDA metrics"],
    technologies: ["Python", "Playwright"],
    privacy_level: "private",
    include: true,
    evidence_path: "Resume/Projects/private-client.md",
    body: "NDA-protected project details. This item must never be sent to cloud AI by default."
  },
  {
    id: "exp-education",
    type: "education",
    title: "Computer Science",
    org: "Shanghai Institute of Technology",
    role: "B.S. Candidate",
    start: "2022",
    end: "2026",
    tags: ["Algorithms", "Systems"],
    metrics: ["ICPC regional training", "Top 5% coursework"],
    technologies: ["C++", "Rust", "TypeScript"],
    privacy_level: "public",
    include: true,
    evidence_path: "Resume/Education/cs.md",
    body: "Focused on systems, algorithms, product engineering, and AI-assisted developer tools."
  }
];

export const sampleProvider: AiProviderConfig = {
  provider: "deepseek",
  base_url: "https://api.deepseek.com",
  model: "deepseek-v4-flash",
  api_key_saved: false
};

export const sampleVersions: ResumeVersion[] = [
  {
    id: "ver-001",
    created_at: "2026-06-18T10:30:00.000Z",
    target_role: "AI Product Engineer",
    template: "ats-classic",
    selected_experience_ids: ["exp-obsidian-resume", "exp-ai-scientist", "exp-education"],
    ai_payload_summary: "3 public/sensitive items, 1 private item excluded",
    resume_json_path: "%APPDATA%/AutoResume/versions/ver-001/resume.json",
    tex_path: "%APPDATA%/AutoResume/versions/ver-001/resume.tex",
    pdf_path: "%APPDATA%/AutoResume/versions/ver-001/resume.pdf",
    compile_log_path: "%APPDATA%/AutoResume/versions/ver-001/compile.log",
    status: "compiled"
  }
];
