import {
  Archive,
  Bot,
  CheckCircle2,
  Clock3,
  Database,
  Download,
  Eye,
  FileText,
  FolderOpen,
  History,
  KeyRound,
  LayoutDashboard,
  Lock,
  Map,
  Network,
  Play,
  RefreshCcw,
  Save,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  UserRound
} from "lucide-react";
import type { Dispatch, ReactNode, SetStateAction } from "react";
import { useEffect, useMemo, useState } from "react";
import type {
  AiPayloadPreview,
  ExperienceItem,
  Profile,
  ResumeConstraints,
  ResumeDraft,
  ResumeTemplateId,
  ResumeVersion
} from "./types";
import { sampleExperience, sampleProfile, sampleProvider, sampleVersions } from "./data/sample";
import {
  compilePdf,
  generateResumeDraft,
  listVersions,
  previewAiPayload,
  saveApiKey,
  saveProfile,
  scanVault,
  selectVault
} from "./lib/api";
import { buildVaultGraph } from "./lib/graph";
import { estimateResumeLines, renderResumeLatex } from "./lib/latex";
import { summarizePayload } from "./lib/privacy";

type View = "onboarding" | "vault" | "studio" | "history" | "settings";

const navItems: Array<{ id: View; label: string; icon: typeof LayoutDashboard }> = [
  { id: "onboarding", label: "Onboarding", icon: LayoutDashboard },
  { id: "vault", label: "Vault Map", icon: Map },
  { id: "studio", label: "Resume Studio", icon: FileText },
  { id: "history", label: "History", icon: History },
  { id: "settings", label: "Settings", icon: Settings }
];

const defaultConstraints: ResumeConstraints = {
  max_pages: 1,
  tone: "impact",
  language: "chinese",
  template: "ats-classic"
};

const languageLabels: Record<ResumeConstraints["language"], string> = {
  chinese: "中文",
  english: "English"
};

function App() {
  const [activeView, setActiveView] = useState<View>("studio");
  const [vaultPath, setVaultPath] = useState("C:\\Users\\You\\Documents\\ObsidianVault");
  const [resumeFolder, setResumeFolder] = useState("C:\\Users\\You\\Documents\\ObsidianVault\\Resume");
  const [profile, setProfile] = useState<Profile>(sampleProfile);
  const [experiences, setExperiences] = useState<ExperienceItem[]>(sampleExperience);
  const [versions, setVersions] = useState<ResumeVersion[]>(sampleVersions);
  const [targetRole, setTargetRole] = useState("AI 产品工程师");
  const [jobDescription, setJobDescription] = useState(
    "构建重视隐私的 AI 工具，设计产品工作流，并交付本地优先的桌面应用。"
  );
  const [constraints, setConstraints] = useState<ResumeConstraints>(defaultConstraints);
  const [payload, setPayload] = useState<AiPayloadPreview | null>(null);
  const [draft, setDraft] = useState<ResumeDraft | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [apiKeyDraft, setApiKeyDraft] = useState("");
  const [status, setStatus] = useState("已就绪。请先预览并确认 payload，再调用云端 AI。");
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    void listVersions().then(setVersions).catch(() => undefined);
  }, []);

  const selectedExperiences = useMemo(() => experiences.filter((item) => item.include), [experiences]);
  const privateSelectedCount = useMemo(
    () => selectedExperiences.filter((item) => item.privacy_level === "private").length,
    [selectedExperiences]
  );
  const graph = useMemo(() => buildVaultGraph(experiences), [experiences]);
  const latexPreview = useMemo(() => {
    if (!draft) return "";
    return renderResumeLatex({ profile, draft, template: constraints.template, language: constraints.language });
  }, [constraints.language, constraints.template, draft, profile]);
  const estimatedLines = draft ? estimateResumeLines(draft) : 0;

  async function runWithStatus<T>(message: string, action: () => Promise<T>) {
    setIsBusy(true);
    setStatus(message);
    try {
      return await action();
    } finally {
      setIsBusy(false);
    }
  }

  async function handleSelectVault() {
    const path = await runWithStatus("Opening local vault picker...", selectVault);
    if (path) {
      setVaultPath(path);
      setResumeFolder(`${path}\\Resume`);
      setStatus("Vault path selected. Scan when ready.");
    }
  }

  async function handleScanVault() {
    const result = await runWithStatus("Scanning local Obsidian Markdown notes...", () => scanVault(vaultPath));
    setResumeFolder(result.resume_folder);
    setProfile(result.profile);
    setExperiences(result.experiences);
    setStatus(
      result.warnings.length > 0
        ? `Scan completed with ${result.warnings.length} warning.`
        : `Scan completed: ${result.experiences.length} experience notes indexed.`
    );
  }

  async function handleSaveProfile() {
    const saved = await runWithStatus("Saving profile locally...", () => saveProfile(profile));
    setProfile(saved);
    setStatus("Profile saved locally.");
  }

  async function handlePreviewPayload() {
    const preview = await runWithStatus("Building AI payload preview locally...", () =>
      previewAiPayload({
        targetRole,
        jobDescription,
        profile,
        experiences,
        constraints
      })
    );
    setPayload(preview);
    setDraft(null);
    setConfirmed(false);
    setStatus(`Payload ready: ${summarizePayload(preview)}，语言：${languageLabels[preview.constraints.language]}。`);
  }

  async function handleGenerateDraft() {
    if (!payload || !confirmed) {
      setStatus("Confirm the payload preview before generating.");
      return;
    }
    const nextDraft = await runWithStatus("Generating resume draft from confirmed payload...", () =>
      generateResumeDraft(payload)
    );
    setDraft(nextDraft);
    setStatus("Draft generated. Review the one-page preview before compiling PDF.");
  }

  async function handleCompilePdf() {
    if (!draft) {
      setStatus("Generate a draft before compiling.");
      return;
    }
    const version = await runWithStatus("Rendering controlled LaTeX and compiling PDF...", () =>
      compilePdf({ profile, draft, template: constraints.template, targetRole, language: constraints.language })
    );
    setVersions((current) => [version, ...current.filter((item) => item.id !== version.id)]);
    setStatus(
      version.status === "compiled"
        ? "PDF compiled and stored in local history."
        : "Draft saved. PDF compilation needs Tauri plus a working LaTeX runtime."
    );
  }

  async function handleSaveApiKey() {
    if (!apiKeyDraft.trim()) {
      setStatus("Paste an API key before saving.");
      return;
    }
    await runWithStatus("Saving AI key to the desktop credential store...", () => saveApiKey(apiKeyDraft.trim()));
    setApiKeyDraft("");
    setStatus("AI key saved. Cloud generation is still gated by payload confirmation.");
  }

  function updateExperience(id: string, changes: Partial<ExperienceItem>) {
    setExperiences((items) => items.map((item) => (item.id === id ? { ...item, ...changes } : item)));
    setPayload(null);
    setDraft(null);
    setConfirmed(false);
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <FileText size={22} />
          </div>
          <div>
            <strong>AutoResume</strong>
            <span>Local-first AI resumes</span>
          </div>
        </div>

        <nav className="nav-list" aria-label="Primary">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={activeView === item.id ? "nav-item active" : "nav-item"}
                onClick={() => setActiveView(item.id)}
                type="button"
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="privacy-card">
          <ShieldCheck size={18} />
          <strong>Cloud gated</strong>
          <span>{privateSelectedCount} selected private item{privateSelectedCount === 1 ? "" : "s"} blocked</span>
        </div>
      </aside>

      <main className="main-shell">
        <header className="topbar">
          <div>
            <h1>{titleForView(activeView)}</h1>
            <p>{status}</p>
          </div>
          <div className="top-actions">
          <StatusPill icon={Database} text="%APPDATA%\\AutoResume" />
          <StatusPill icon={Lock} text={`Output: ${languageLabels[constraints.language]}`} />
          </div>
        </header>

        {activeView === "onboarding" && (
          <OnboardingView
            vaultPath={vaultPath}
            resumeFolder={resumeFolder}
            isBusy={isBusy}
            onSelectVault={handleSelectVault}
            onScanVault={handleScanVault}
          />
        )}

        {activeView === "vault" && (
          <VaultMapView experiences={experiences} graph={graph} onToggleExperience={updateExperience} />
        )}

        {activeView === "studio" && (
          <StudioView
            profile={profile}
            setProfile={setProfile}
            targetRole={targetRole}
            setTargetRole={setTargetRole}
            jobDescription={jobDescription}
            setJobDescription={setJobDescription}
            constraints={constraints}
            setConstraints={setConstraints}
            experiences={experiences}
            updateExperience={updateExperience}
            payload={payload}
            draft={draft}
            latexPreview={latexPreview}
            estimatedLines={estimatedLines}
            languageLabel={languageLabels[constraints.language]}
            confirmed={confirmed}
            setConfirmed={setConfirmed}
            isBusy={isBusy}
            onSaveProfile={handleSaveProfile}
            onPreviewPayload={handlePreviewPayload}
            onGenerateDraft={handleGenerateDraft}
            onCompilePdf={handleCompilePdf}
          />
        )}

        {activeView === "history" && <HistoryView versions={versions} />}

        {activeView === "settings" && (
          <SettingsView
            template={constraints.template}
            language={constraints.language}
            setConstraints={setConstraints}
            apiKeyDraft={apiKeyDraft}
            setApiKeyDraft={setApiKeyDraft}
            onSaveApiKey={handleSaveApiKey}
            isBusy={isBusy}
          />
        )}
      </main>
    </div>
  );
}

function titleForView(view: View) {
  switch (view) {
    case "onboarding":
      return "Connect your local workspace";
    case "vault":
      return "Visualize Obsidian experience";
    case "history":
      return "Resume history";
    case "settings":
      return "Local and AI settings";
    default:
      return "Resume Studio";
  }
}

function StatusPill({ icon: Icon, text }: { icon: typeof Database; text: string }) {
  return (
    <div className="status-pill">
      <Icon size={15} />
      <span>{text}</span>
    </div>
  );
}

function OnboardingView({
  vaultPath,
  resumeFolder,
  isBusy,
  onSelectVault,
  onScanVault
}: {
  vaultPath: string;
  resumeFolder: string;
  isBusy: boolean;
  onSelectVault: () => void;
  onScanVault: () => void;
}) {
  return (
    <section className="onboarding-grid">
      <div className="panel hero-panel">
        <div>
          <h2>From Obsidian notes to a one-page resume</h2>
          <p>
            AutoResume reads a dedicated Resume folder, indexes local Markdown evidence, and keeps cloud AI behind
            an explicit payload preview.
          </p>
        </div>
        <div className="hero-actions">
          <button className="primary-button" onClick={onSelectVault} type="button" disabled={isBusy}>
            <FolderOpen size={17} />
            Select vault
          </button>
          <button className="secondary-button" onClick={onScanVault} type="button" disabled={isBusy}>
            <RefreshCcw size={17} />
            Scan now
          </button>
        </div>
      </div>

      <div className="panel setup-panel">
        <StepItem
          icon={FolderOpen}
          title="Vault path"
          detail={vaultPath}
          state="Selected"
        />
        <StepItem
          icon={Archive}
          title="Resume folder"
          detail={resumeFolder}
          state="Template source"
        />
        <StepItem
          icon={ShieldCheck}
          title="AI boundary"
          detail="Private notes stay local; outbound content requires confirmation."
          state="Enabled"
        />
      </div>

      <div className="panel template-panel">
        <h3>Obsidian folder contract</h3>
        <div className="folder-tree">
          <span>Resume/Profile.md</span>
          <span>Resume/Projects/*.md</span>
          <span>Resume/Work/*.md</span>
          <span>Resume/Education/*.md</span>
          <span>Resume/Skills/*.md</span>
        </div>
      </div>
    </section>
  );
}

function StepItem({
  icon: Icon,
  title,
  detail,
  state
}: {
  icon: typeof FolderOpen;
  title: string;
  detail: string;
  state: string;
}) {
  return (
    <div className="step-item">
      <Icon size={18} />
      <div>
        <strong>{title}</strong>
        <span>{detail}</span>
      </div>
      <em>{state}</em>
    </div>
  );
}

function VaultMapView({
  experiences,
  graph,
  onToggleExperience
}: {
  experiences: ExperienceItem[];
  graph: ReturnType<typeof buildVaultGraph>;
  onToggleExperience: (id: string, changes: Partial<ExperienceItem>) => void;
}) {
  const sorted = [...experiences].sort((a, b) => (b.start || "").localeCompare(a.start || ""));

  return (
    <section className="vault-grid">
      <div className="panel timeline-panel">
        <div className="section-heading">
          <div>
            <h2>Experience timeline</h2>
            <p>{experiences.length} notes indexed from local Markdown.</p>
          </div>
          <Network size={20} />
        </div>
        <div className="timeline">
          {sorted.map((item) => (
            <article key={item.id} className="timeline-item">
              <div className={`timeline-dot ${item.privacy_level}`} />
              <div>
                <div className="timeline-title">
                  <strong>{item.title}</strong>
                  <span>{item.start || "No date"} - {item.end || "Present"}</span>
                </div>
                <p>{item.body}</p>
                <TagRow tags={[item.type, item.privacy_level, ...item.tags.slice(0, 3)]} />
              </div>
              <label className="toggle-row">
                <input
                  checked={item.include}
                  onChange={(event) => onToggleExperience(item.id, { include: event.target.checked })}
                  type="checkbox"
                />
                Include
              </label>
            </article>
          ))}
        </div>
      </div>

      <div className="panel graph-panel">
        <div className="section-heading">
          <div>
            <h2>Knowledge graph</h2>
            <p>Tags and projects expose reusable resume evidence.</p>
          </div>
          <Map size={20} />
        </div>
        <div className="graph-canvas">
          {graph.nodes.slice(0, 14).map((node, index) => (
            <div
              key={node.id}
              className={`graph-node graph-node-${node.type === "custom" ? "tag" : "item"} node-${index % 6}`}
            >
              {node.label}
            </div>
          ))}
        </div>
        <div className="graph-stats">
          <Metric label="Nodes" value={graph.nodes.length.toString()} />
          <Metric label="Edges" value={graph.edges.length.toString()} />
          <Metric label="Private" value={experiences.filter((item) => item.privacy_level === "private").length.toString()} />
        </div>
      </div>
    </section>
  );
}

function StudioView({
  profile,
  setProfile,
  targetRole,
  setTargetRole,
  jobDescription,
  setJobDescription,
  constraints,
  setConstraints,
  experiences,
  updateExperience,
  payload,
  draft,
  latexPreview,
  estimatedLines,
  languageLabel,
  confirmed,
  setConfirmed,
  isBusy,
  onSaveProfile,
  onPreviewPayload,
  onGenerateDraft,
  onCompilePdf
}: {
  profile: Profile;
  setProfile: (profile: Profile) => void;
  targetRole: string;
  setTargetRole: (value: string) => void;
  jobDescription: string;
  setJobDescription: (value: string) => void;
  constraints: ResumeConstraints;
  setConstraints: (value: ResumeConstraints) => void;
  experiences: ExperienceItem[];
  updateExperience: (id: string, changes: Partial<ExperienceItem>) => void;
  payload: AiPayloadPreview | null;
  draft: ResumeDraft | null;
  latexPreview: string;
  estimatedLines: number;
  languageLabel: string;
  confirmed: boolean;
  setConfirmed: (value: boolean) => void;
  isBusy: boolean;
  onSaveProfile: () => void;
  onPreviewPayload: () => void;
  onGenerateDraft: () => void;
  onCompilePdf: () => void;
}) {
  return (
    <section className="studio-grid">
      <div className="studio-left">
        <div className="panel profile-panel">
          <div className="section-heading">
            <div>
              <h2>Personal profile</h2>
              <p>Saved locally and inserted into every version.</p>
            </div>
            <UserRound size={20} />
          </div>
          <div className="form-grid">
            <TextField label="Name" value={profile.name} onChange={(name) => setProfile({ ...profile, name })} />
            <TextField
              label="Headline"
              value={profile.headline}
              onChange={(headline) => setProfile({ ...profile, headline })}
            />
            <TextField label="Email" value={profile.email} onChange={(email) => setProfile({ ...profile, email })} />
            <TextField label="Location" value={profile.location} onChange={(location) => setProfile({ ...profile, location })} />
          </div>
          <button className="secondary-button compact" onClick={onSaveProfile} type="button" disabled={isBusy}>
            <Save size={16} />
            Save locally
          </button>
        </div>

        <div className="panel target-panel">
          <div className="section-heading">
            <div>
              <h2>Target role</h2>
              <p>Used for ranking and bullet rewriting.</p>
            </div>
            <Sparkles size={20} />
          </div>
          <TextField label="Role" value={targetRole} onChange={setTargetRole} />
          <label className="field">
            <span>Job description</span>
            <textarea value={jobDescription} onChange={(event) => setJobDescription(event.target.value)} rows={5} />
          </label>
          <SettingGroup label="Output language">
            <LanguagePicker
              value={constraints.language}
              onChange={(language) => setConstraints({ ...constraints, language })}
            />
          </SettingGroup>
          <SettingGroup label="Resume template">
            <TemplatePicker
              value={constraints.template}
              onChange={(template) => setConstraints({ ...constraints, template })}
            />
          </SettingGroup>
        </div>

        <div className="panel experience-panel">
          <div className="section-heading">
            <div>
              <h2>Selected evidence</h2>
              <p>Private items are blocked from outbound AI payloads.</p>
            </div>
            <Eye size={20} />
          </div>
          <div className="experience-list">
            {experiences.map((item) => (
              <label key={item.id} className="experience-row">
                <input
                  checked={item.include}
                  onChange={(event) => updateExperience(item.id, { include: event.target.checked })}
                  type="checkbox"
                />
                <div>
                  <strong>{item.title}</strong>
                  <span>{item.evidence_path}</span>
                  <TagRow tags={[item.privacy_level, ...item.technologies.slice(0, 3)]} />
                </div>
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className="studio-center">
        <div className="panel payload-panel">
          <div className="section-heading">
            <div>
              <h2>AI payload preview</h2>
              <p>Nothing leaves the machine until this preview is confirmed.</p>
            </div>
            <Bot size={20} />
          </div>
          <div className="action-row">
            <button className="primary-button" onClick={onPreviewPayload} type="button" disabled={isBusy}>
              <Eye size={17} />
              Preview payload
            </button>
            <button className="secondary-button" onClick={onGenerateDraft} type="button" disabled={isBusy || !payload || !confirmed}>
              <Send size={17} />
              {payload && !confirmed ? "Confirm first" : "Generate draft"}
            </button>
          </div>

          {payload ? (
            <div className="payload-box">
              <Metric label="Outbound items" value={payload.selected_experience.length.toString()} />
              <Metric label="Private blocked" value={payload.excluded_private_count.toString()} />
              <Metric label="Language" value={languageLabel} />
              <Metric label="Template" value={payload.constraints.template} />
              <pre>{JSON.stringify(payload, null, 2)}</pre>
              <label className="confirm-row">
                <input checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} type="checkbox" />
                I confirm this exact payload may be sent to the configured AI provider.
              </label>
            </div>
          ) : (
            <div className="empty-state">
              <ShieldCheck size={28} />
              <strong>Build the preview first</strong>
              <span>The app will redact private notes and show the complete outbound JSON.</span>
            </div>
          )}
        </div>

        <div className="panel latex-panel">
          <div className="section-heading">
            <div>
              <h2>LaTeX control</h2>
              <p>AI writes structured content; local template owns layout.</p>
            </div>
            <FileText size={20} />
          </div>
          <div className="line-budget">
            <Metric label="Estimated lines" value={draft ? estimatedLines.toString() : "--"} />
            <Metric label="Page target" value="1" />
            <Metric label="Risk" value={draft && estimatedLines > 48 ? "Trim" : "OK"} />
          </div>
          <pre className="latex-code">{latexPreview || "Generate a draft to preview controlled LaTeX here."}</pre>
        </div>
      </div>

      <div className="studio-right">
        <div className="panel resume-preview-panel">
          <div className="section-heading">
            <div>
              <h2>One-page preview</h2>
              <p>ATS-friendly single-column PDF composition.</p>
            </div>
            <Download size={20} />
          </div>
          <ResumePreview profile={profile} draft={draft} template={constraints.template} language={constraints.language} />
          <button
            className={draft ? "primary-button full-width" : "secondary-button full-width locked-button"}
            onClick={onCompilePdf}
            type="button"
            disabled={isBusy || !draft}
            title={draft ? "Compile the current draft as a local PDF" : "Generate a draft before compiling PDF"}
          >
            {draft ? <Play size={17} /> : <Lock size={17} />}
            {draft ? "Compile PDF" : "Generate draft first"}
          </button>
        </div>
      </div>
    </section>
  );
}

function TextField({
  label,
  value,
  onChange
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function TemplatePicker({
  value,
  onChange
}: {
  value: ResumeTemplateId;
  onChange: (value: ResumeTemplateId) => void;
}) {
  const templates: Array<{ id: ResumeTemplateId; label: string }> = [
    { id: "ats-classic", label: "ATS Classic" },
    { id: "modern-teal", label: "Modern Teal" },
    { id: "research", label: "Research" }
  ];

  return (
    <div className="segmented" role="radiogroup" aria-label="Template">
      {templates.map((template) => (
        <button
          key={template.id}
          className={value === template.id ? "selected" : ""}
          onClick={() => onChange(template.id)}
          type="button"
        >
          {template.label}
        </button>
      ))}
    </div>
  );
}

function LanguagePicker({
  value,
  onChange
}: {
  value: ResumeConstraints["language"];
  onChange: (value: ResumeConstraints["language"]) => void;
}) {
  const languages: Array<{ id: ResumeConstraints["language"]; label: string }> = [
    { id: "chinese", label: "中文" },
    { id: "english", label: "English" }
  ];

  return (
    <div className="segmented two-up" role="radiogroup" aria-label="Output language">
      {languages.map((language) => (
        <button
          key={language.id}
          className={value === language.id ? "selected" : ""}
          onClick={() => onChange(language.id)}
          type="button"
        >
          {language.label}
        </button>
      ))}
    </div>
  );
}

function SettingGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="setting-group">
      <span>{label}</span>
      {children}
    </div>
  );
}

function ResumePreview({
  profile,
  draft,
  template,
  language
}: {
  profile: Profile;
  draft: ResumeDraft | null;
  template: ResumeTemplateId;
  language: ResumeConstraints["language"];
}) {
  const contactItems = [profile.email, profile.phone, profile.location].filter(Boolean);
  const profileSummary = draft?.summary || profile.summary;

  return (
    <div className={`resume-page ${template}`}>
      <div className="resume-top-rule" />
      <header className="resume-header">
        <div className="resume-identity">
          <h2>{profile.name}</h2>
          <p>{profile.headline}</p>
        </div>
        <div className="resume-contact">
          {contactItems.map((item) => (
            <span key={item}>{item}</span>
          ))}
          {profile.links.slice(0, 2).map((link) => (
            <span key={`${link.label}-${link.url}`}>
              {link.label}: {link.url}
            </span>
          ))}
        </div>
      </header>

      <div className="resume-summary-block">
        <span>{language === "chinese" ? "简介" : "Profile"}</span>
        <p>{profileSummary}</p>
      </div>

      {draft ? (
        draft.sections.map((section) => (
          <section className="resume-section" key={section.id}>
            <div className="resume-section-title">
              <h3>{section.title}</h3>
            </div>
            <ul>
              {section.bullets.map((bullet) => (
                <li key={`${section.id}-${bullet.source_item_id}-${bullet.text}`}>{bullet.text}</li>
              ))}
            </ul>
          </section>
        ))
      ) : (
        <div className="resume-skeleton" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>
      )}
    </div>
  );
}

function HistoryView({ versions }: { versions: ResumeVersion[] }) {
  return (
    <section className="panel history-panel">
      <div className="section-heading">
        <div>
          <h2>Immutable local versions</h2>
          <p>Each run stores JSON, TeX, compile log, and PDF output paths together.</p>
        </div>
        <Clock3 size={20} />
      </div>
      <div className="version-table">
        <div className="version-row header">
          <span>Created</span>
          <span>Target</span>
          <span>Template</span>
          <span>Status</span>
          <span>Artifacts</span>
        </div>
        {versions.map((version) => (
          <div key={version.id} className="version-row">
            <span>{new Date(version.created_at).toLocaleString()}</span>
            <strong>{version.target_role}</strong>
            <span>{version.template}</span>
            <StatusBadge status={version.status} />
            <span className="artifact-path">{version.pdf_path || version.tex_path}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function SettingsView({
  template,
  language,
  setConstraints,
  apiKeyDraft,
  setApiKeyDraft,
  onSaveApiKey,
  isBusy
}: {
  template: ResumeTemplateId;
  language: ResumeConstraints["language"];
  setConstraints: Dispatch<SetStateAction<ResumeConstraints>>;
  apiKeyDraft: string;
  setApiKeyDraft: (value: string) => void;
  onSaveApiKey: () => void;
  isBusy: boolean;
}) {
  return (
    <section className="settings-grid">
      <div className="panel">
        <div className="section-heading">
          <div>
            <h2>AI provider</h2>
            <p>API keys are stored through the desktop credential layer, not project files.</p>
          </div>
          <KeyRound size={20} />
        </div>
        <div className="settings-list">
          <StepItem icon={Bot} title="Provider" detail={sampleProvider.provider} state="Configured" />
          <StepItem icon={Database} title="Base URL" detail={sampleProvider.base_url} state="Editable" />
          <StepItem icon={Sparkles} title="Model" detail={sampleProvider.model} state="Default" />
        </div>
        <div className="api-key-row">
          <label className="field">
            <span>API key</span>
            <input
              value={apiKeyDraft}
              onChange={(event) => setApiKeyDraft(event.target.value)}
              placeholder="Stored in Windows Credential Manager"
              type="password"
            />
          </label>
          <button className="secondary-button" onClick={onSaveApiKey} type="button" disabled={isBusy}>
            <KeyRound size={16} />
            Save key
          </button>
        </div>
      </div>

      <div className="panel">
        <div className="section-heading">
          <div>
            <h2>PDF runtime</h2>
            <p>Uses local TeX Live first, with Tectonic only as a fallback.</p>
          </div>
          <FileText size={20} />
        </div>
        <SettingGroup label="Output language">
          <LanguagePicker
            value={language}
            onChange={(nextLanguage) => setConstraints((current) => ({ ...current, language: nextLanguage }))}
          />
        </SettingGroup>
        <SettingGroup label="Resume template">
          <TemplatePicker
            value={template}
            onChange={(nextTemplate) => setConstraints((current) => ({ ...current, template: nextTemplate }))}
          />
        </SettingGroup>
      </div>
    </section>
  );
}

function StatusBadge({ status }: { status: ResumeVersion["status"] }) {
  return (
    <span className={`status-badge ${status}`}>
      {status === "compiled" ? <CheckCircle2 size={14} /> : <Clock3 size={14} />}
      {status}
    </span>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function TagRow({ tags }: { tags: string[] }) {
  return (
    <div className="tag-row">
      {tags.map((tag) => (
        <span key={tag}>{tag}</span>
      ))}
    </div>
  );
}

export default App;
