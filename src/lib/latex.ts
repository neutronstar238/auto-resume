import type { Profile, ResumeDraft, ResumeTemplateId } from "../types";

export function escapeLatex(value: string) {
  return value
    .replace(/\\/g, "\\textbackslash{}")
    .replace(/&/g, "\\&")
    .replace(/%/g, "\\%")
    .replace(/\$/g, "\\$")
    .replace(/#/g, "\\#")
    .replace(/_/g, "\\_")
    .replace(/{/g, "\\{")
    .replace(/}/g, "\\}")
    .replace(/~/g, "\\textasciitilde{}")
    .replace(/\^/g, "\\textasciicircum{}");
}

export function renderResumeLatex(args: {
  profile: Profile;
  draft: ResumeDraft;
  template: ResumeTemplateId;
  language?: "english" | "chinese";
}) {
  const accent = args.template === "modern-teal" ? "0B6F6A" : args.template === "research" ? "2F5597" : "111111";
  const sections = args.draft.sections
    .map((section) => {
      const bullets = section.bullets
        .map((bullet) => `\\resumeItem{${escapeLatex(bullet.text)}}`)
        .join("\n");
      return `\\section*{${escapeLatex(section.title)}}\n\\begin{itemize}\n${bullets}\n\\end{itemize}`;
    })
    .join("\n\n");

  const contact = [
    args.profile.email,
    args.profile.phone,
    args.profile.location,
    ...args.profile.links.slice(0, 2).map((link) => `${link.label}: ${link.url}`)
  ]
    .filter(Boolean)
    .map(escapeLatex)
    .join(" \\enspace\\textbar\\enspace ");

  return String.raw`\documentclass[10pt,letterpaper]{article}
\usepackage[margin=0.52in]{geometry}
\usepackage{xcolor}
\usepackage{enumitem}
\usepackage{hyperref}
\usepackage{titlesec}
\usepackage{fontspec}
\setmainfont{Arial}
\definecolor{accent}{HTML}{${accent}}
\definecolor{text}{HTML}{171D1B}
\definecolor{muted}{HTML}{58635F}
\definecolor{line}{HTML}{D8E2DF}
\hypersetup{colorlinks=true,urlcolor=accent}
\pagestyle{empty}
\setlength{\parindent}{0pt}
\setlength{\parskip}{1.5pt}
\setlist[itemize]{leftmargin=0.17in,itemsep=2pt,topsep=3pt,parsep=0pt,partopsep=0pt}
\titlespacing*{\section}{0pt}{8pt}{3pt}
\titleformat{\section}{\normalsize\bfseries\color{accent}}{}{0pt}{}[\vspace{-4pt}{\color{line}\titlerule}]
\newcommand{\resumeItem}[1]{\item {\fontsize{9.35pt}{11.2pt}\selectfont #1}}
\begin{document}
\color{text}
{\color{accent}\rule{\textwidth}{1.3pt}}\vspace{6pt}

\begin{minipage}[t]{0.61\textwidth}
{\fontsize{22pt}{24pt}\selectfont\textbf{${escapeLatex(args.profile.name)}}}\\[-1pt]
{\normalsize\bfseries\color{accent}${escapeLatex(args.profile.headline)}}
\end{minipage}
\hfill
\begin{minipage}[t]{0.35\textwidth}
\raggedleft{\fontsize{8.45pt}{10pt}\selectfont\color{muted}${contact}}
\end{minipage}

\vspace{7pt}
\noindent\begin{tabular}{@{}p{0.12\textwidth}@{\hspace{8pt}}p{0.82\textwidth}@{}}
{\scriptsize\bfseries\color{accent}${args.language === "chinese" ? "简介" : "PROFILE"}} & {\fontsize{9.3pt}{11.1pt}\selectfont ${escapeLatex(args.draft.summary)}}
\end{tabular}
\vspace{2pt}

${sections}
\end{document}
`;
}

export function estimateResumeLines(draft: ResumeDraft) {
  const summaryLines = Math.ceil(draft.summary.length / 95);
  const bulletLines = draft.sections.reduce((total, section) => {
    return total + 2 + section.bullets.reduce((sum, bullet) => sum + Math.max(1, Math.ceil(bullet.text.length / 105)), 0);
  }, 0);

  return summaryLines + bulletLines + 6;
}
