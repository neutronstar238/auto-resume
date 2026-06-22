import type { ExperienceItem, ExperienceType, PrivacyLevel, Profile } from "../types";

const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

export interface ParsedMarkdown {
  frontmatter: Record<string, unknown>;
  body: string;
}

export function parseMarkdownNote(raw: string): ParsedMarkdown {
  const match = raw.match(FRONTMATTER_RE);
  if (!match) {
    return { frontmatter: {}, body: raw.trim() };
  }

  return {
    frontmatter: parseSimpleYaml(match[1]),
    body: raw.slice(match[0].length).trim()
  };
}

export function parseSimpleYaml(raw: string): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  let currentListKey: string | undefined;

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    if (currentListKey && trimmed.startsWith("- ")) {
      const current = result[currentListKey];
      if (Array.isArray(current)) {
        current.push(stripQuotes(trimmed.slice(2).trim()));
      }
      continue;
    }

    const separator = trimmed.indexOf(":");
    if (separator === -1) {
      currentListKey = undefined;
      continue;
    }

    const key = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim();
    if (!value) {
      result[key] = [];
      currentListKey = key;
    } else {
      result[key] = parseYamlValue(value);
      currentListKey = undefined;
    }
  }

  return result;
}

function parseYamlValue(value: string): unknown {
  if (value === "true") return true;
  if (value === "false") return false;
  if (/^\[.*\]$/.test(value)) {
    const inner = value.slice(1, -1).trim();
    if (!inner) return [];
    return inner.split(",").map((part) => stripQuotes(part.trim()));
  }
  return stripQuotes(value);
}

function stripQuotes(value: string) {
  return value.replace(/^["']|["']$/g, "");
}

function asString(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function asStringArray(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function normalizeType(value: unknown): ExperienceType {
  const candidate = asString(value, "custom");
  return ["project", "work", "education", "skill", "award", "custom"].includes(candidate)
    ? (candidate as ExperienceType)
    : "custom";
}

function normalizePrivacy(value: unknown): PrivacyLevel {
  const candidate = asString(value, "sensitive");
  return ["public", "sensitive", "private"].includes(candidate) ? (candidate as PrivacyLevel) : "sensitive";
}

export function noteToExperience(path: string, raw: string): ExperienceItem {
  const parsed = parseMarkdownNote(raw);
  const frontmatter = parsed.frontmatter;
  const title = asString(frontmatter.title, path.split(/[\\/]/).pop()?.replace(/\.md$/i, "") || "Untitled");

  return {
    id: asString(frontmatter.id, slugFromPath(path)),
    type: normalizeType(frontmatter.type),
    title,
    org: asString(frontmatter.org) || undefined,
    role: asString(frontmatter.role) || undefined,
    start: asString(frontmatter.start) || undefined,
    end: asString(frontmatter.end) || undefined,
    tags: asStringArray(frontmatter.tags),
    metrics: asStringArray(frontmatter.metrics),
    technologies: asStringArray(frontmatter.technologies),
    privacy_level: normalizePrivacy(frontmatter.privacy_level),
    include: typeof frontmatter.include === "boolean" ? frontmatter.include : true,
    evidence_path: path,
    body: parsed.body
  };
}

export function noteToProfile(raw: string): Profile {
  const parsed = parseMarkdownNote(raw);
  const frontmatter = parsed.frontmatter;

  return {
    name: asString(frontmatter.name, "Unnamed"),
    headline: asString(frontmatter.headline),
    email: asString(frontmatter.email),
    phone: asString(frontmatter.phone),
    location: asString(frontmatter.location),
    links: asStringArray(frontmatter.links).map((link) => ({ label: link, url: link })),
    summary: parsed.body || asString(frontmatter.summary)
  };
}

function slugFromPath(path: string) {
  return path
    .replace(/\\/g, "/")
    .replace(/\.md$/i, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
