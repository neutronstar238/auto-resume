use crate::models::{Profile, ResumeDraft, ResumeVersion};
use anyhow::{Context, Result};
use chrono::Utc;
use std::fs;
use std::path::PathBuf;
use std::process::Command;
use tauri::{AppHandle, Manager};

pub fn compile_resume_pdf(
    app: &AppHandle,
    profile: Profile,
    draft: ResumeDraft,
    template: String,
    target_role: String,
    language: String,
) -> Result<ResumeVersion> {
    let version_id = format!("ver-{}", Utc::now().timestamp_millis());
    let version_dir = app
        .path()
        .app_data_dir()
        .context("app data dir unavailable")?
        .join("versions")
        .join(&version_id);
    fs::create_dir_all(&version_dir)?;

    let resume_json_path = version_dir.join("resume.json");
    let tex_path = version_dir.join("resume.tex");
    let pdf_path = version_dir.join("resume.pdf");
    let compile_log_path = version_dir.join("compile.log");
    let selected_experience_ids = draft
        .sections
        .iter()
        .flat_map(|section| {
            section
                .bullets
                .iter()
                .map(|bullet| bullet.source_item_id.clone())
        })
        .collect::<Vec<_>>();

    fs::write(&resume_json_path, serde_json::to_string_pretty(&draft)?)?;
    fs::write(&tex_path, render_latex(&profile, &draft, &template, &language))?;

    let compile_result = run_latex_engine(&version_dir, &tex_path, &compile_log_path);
    let (status, final_pdf_path) = if compile_result.is_ok() && pdf_path.exists() {
        (
            "compiled".to_string(),
            Some(pdf_path.to_string_lossy().to_string()),
        )
    } else {
        ("failed".to_string(), None)
    };

    Ok(ResumeVersion {
        id: version_id,
        created_at: Utc::now().to_rfc3339(),
        target_role,
        template,
        selected_experience_ids,
        ai_payload_summary: "Confirmed payload rendered through controlled LaTeX".to_string(),
        resume_json_path: resume_json_path.to_string_lossy().to_string(),
        tex_path: tex_path.to_string_lossy().to_string(),
        pdf_path: final_pdf_path,
        compile_log_path: compile_log_path.to_string_lossy().to_string(),
        status,
    })
}

fn run_latex_engine(version_dir: &PathBuf, tex_path: &PathBuf, log_path: &PathBuf) -> Result<()> {
    let tex_file = tex_path
        .file_name()
        .and_then(|name| name.to_str())
        .context("TeX file name is not valid UTF-8")?
        .to_string();
    let attempts: Vec<(&str, &str, Vec<String>)> = vec![
        (
            "TeX Live latexmk with XeLaTeX",
            "latexmk",
            vec![
                "-norc".to_string(),
                "-xelatex".to_string(),
                "-interaction=nonstopmode".to_string(),
                "-halt-on-error".to_string(),
                "-synctex=0".to_string(),
                tex_file.clone(),
            ],
        ),
        (
            "TeX Live XeLaTeX direct",
            "xelatex",
            vec![
                "-interaction=nonstopmode".to_string(),
                "-halt-on-error".to_string(),
                tex_file.clone(),
            ],
        ),
        (
            "Tectonic fallback",
            "tectonic",
            vec![
                "--keep-logs".to_string(),
                "--synctex".to_string(),
                "never".to_string(),
                tex_file,
            ],
        ),
    ];
    let mut combined_log = String::new();

    for (label, command, args) in attempts {
        combined_log.push_str(&format!(
            "=== {} ===\ncommand: {} {}\n",
            label,
            command,
            args.join(" ")
        ));
        match Command::new(command)
            .current_dir(version_dir)
            .args(&args)
            .output()
        {
            Ok(output) => {
                combined_log.push_str(&format!(
                    "status: {}\n\nstdout:\n{}\n\nstderr:\n{}\n\n",
                    output.status,
                    String::from_utf8_lossy(&output.stdout),
                    String::from_utf8_lossy(&output.stderr)
                ));
                if output.status.success() {
                    fs::write(log_path, combined_log)?;
                    return Ok(());
                }
            }
            Err(error) => {
                combined_log.push_str(&format!("launch failed: {}\n\n", error));
            }
        }
    }

    fs::write(log_path, combined_log)?;
    anyhow::bail!("no LaTeX compiler succeeded")
}

fn render_latex(profile: &Profile, draft: &ResumeDraft, template: &str, language: &str) -> String {
    let accent = match template {
        "modern-teal" => "0B6F6A",
        "research" => "2F5597",
        _ => "111111",
    };
    let sections = draft
        .sections
        .iter()
        .map(|section| {
            let bullets = section
                .bullets
                .iter()
                .map(|bullet| format!("\\resumeItem{{{}}}", escape_latex(&bullet.text)))
                .collect::<Vec<_>>()
                .join("\n");
            format!(
                "\\section*{{{}}}\n\\begin{{itemize}}\n{}\n\\end{{itemize}}",
                escape_latex(&section.title),
                bullets
            )
        })
        .collect::<Vec<_>>()
        .join("\n\n");
    let mut contact_items = vec![
        profile.email.clone(),
        profile.phone.clone(),
        profile.location.clone(),
    ];
    contact_items.extend(
        profile
            .links
            .iter()
            .take(2)
            .map(|link| format!("{}: {}", link.label, link.url)),
    );
    let contact = contact_items
        .iter()
        .filter(|item| !item.is_empty())
        .map(|item| escape_latex(item))
        .collect::<Vec<_>>()
        .join(" \\enspace\\textbar\\enspace ");

    let profile_label = if language == "chinese" {
        "简介"
    } else {
        "PROFILE"
    };

    format!(
        r#"\documentclass[10pt,letterpaper]{{article}}
\usepackage[margin=0.52in]{{geometry}}
\usepackage{{xcolor}}
\usepackage{{enumitem}}
\usepackage{{hyperref}}
\usepackage{{titlesec}}
\usepackage{{fontspec}}
\setmainfont{{Arial}}
\definecolor{{accent}}{{HTML}}{{{accent}}}
\definecolor{{text}}{{HTML}}{{171D1B}}
\definecolor{{muted}}{{HTML}}{{58635F}}
\definecolor{{line}}{{HTML}}{{D8E2DF}}
\hypersetup{{colorlinks=true,urlcolor=accent}}
\pagestyle{{empty}}
\setlength{{\parindent}}{{0pt}}
\setlength{{\parskip}}{{1.5pt}}
\setlist[itemize]{{leftmargin=0.17in,itemsep=2pt,topsep=3pt,parsep=0pt,partopsep=0pt}}
\titlespacing*{{\section}}{{0pt}}{{8pt}}{{3pt}}
\titleformat{{\section}}{{\normalsize\bfseries\color{{accent}}}}{{}}{{0pt}}{{}}[\vspace{{-4pt}}{{\color{{line}}\titlerule}}]
\newcommand{{\resumeItem}}[1]{{\item {{\fontsize{{9.35pt}}{{11.2pt}}\selectfont #1}}}}
\begin{{document}}
\color{{text}}
{{\color{{accent}}\rule{{\textwidth}}{{1.3pt}}}}\vspace{{6pt}}

\begin{{minipage}}[t]{{0.61\textwidth}}
{{\fontsize{{22pt}}{{24pt}}\selectfont\textbf{{{name}}}}}\\[-1pt]
{{\normalsize\bfseries\color{{accent}}{headline}}}
\end{{minipage}}
\hfill
\begin{{minipage}}[t]{{0.35\textwidth}}
\raggedleft{{\fontsize{{8.45pt}}{{10pt}}\selectfont\color{{muted}}{contact}}}
\end{{minipage}}

\vspace{{7pt}}
\noindent\begin{{tabular}}{{@{{}}p{{0.12\textwidth}}@{{\hspace{{8pt}}}}p{{0.82\textwidth}}@{{}}}}
{{\scriptsize\bfseries\color{{accent}}{profile_label}}} & {{\fontsize{{9.3pt}}{{11.1pt}}\selectfont {summary}}}
\end{{tabular}}
\vspace{{2pt}}

{sections}
\end{{document}}
"#,
        accent = accent,
        name = escape_latex(&profile.name),
        headline = escape_latex(&profile.headline),
        contact = contact,
        profile_label = profile_label,
        summary = escape_latex(&draft.summary),
        sections = sections
    )
}

fn escape_latex(value: &str) -> String {
    value
        .replace('\\', "\\textbackslash{}")
        .replace('&', "\\&")
        .replace('%', "\\%")
        .replace('$', "\\$")
        .replace('#', "\\#")
        .replace('_', "\\_")
        .replace('{', "\\{")
        .replace('}', "\\}")
        .replace('~', "\\textasciitilde{}")
        .replace('^', "\\textasciicircum{}")
}
