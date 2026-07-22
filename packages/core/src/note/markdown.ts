import matter from "gray-matter";
import type { ParsedMarkdown } from "./types.js";

const systemFields = new Set(["tags", "createdAt", "updatedAt", "trashedAt"]);
const orderedSystemFields = ["tags", "createdAt", "updatedAt", "trashedAt"];

/**
 * Parses a Markdown string into frontmatter metadata and body content.
 */
export function parseMarkdown(content: string): ParsedMarkdown {
  const parsed = matter(content);

  return {
    frontmatter: normalizeMatterData(parsed.data, extractRawSystemTimestamps(parsed.matter ?? "")),
    body: parsed.content,
  };
}

/**
 * Serializes frontmatter metadata and body content into a Markdown note string.
 */
export function serializeMarkdown(frontmatter: Record<string, unknown>, body: string): string {
  const normalizedBody = body.startsWith("\n") ? body.slice(1) : body;
  return matter.stringify(normalizedBody, orderFrontmatter(frontmatter));
}

/**
 * Extracts user-defined frontmatter fields by removing Lotes system fields.
 */
export function extractCustomMeta(frontmatter: Record<string, unknown>): Record<string, unknown> {
  const custom: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(frontmatter)) {
    if (!systemFields.has(key)) {
      custom[key] = value;
    }
  }
  return custom;
}

/**
 * Orders metadata fields with system fields first and custom fields sorted.
 */
function orderFrontmatter(frontmatter: Record<string, unknown>): Record<string, unknown> {
  const ordered: Record<string, unknown> = {};
  for (const key of orderedSystemFields) {
    if (Object.hasOwn(frontmatter, key)) {
      ordered[key] = frontmatter[key];
    }
  }
  for (const key of Object.keys(frontmatter).filter((key) => !systemFields.has(key)).sort()) {
    ordered[key] = frontmatter[key];
  }
  return ordered;
}

/**
 * Normalizes values returned by the YAML parser into plain core metadata values.
 */
function normalizeMatterData(data: Record<string, unknown>, rawSystemTimestamps: Record<string, string>): Record<string, unknown> {
  const normalized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if ((key === "createdAt" || key === "updatedAt" || key === "trashedAt") && value instanceof Date) {
      normalized[key] = rawSystemTimestamps[key] ?? value.toISOString();
      continue;
    }
    normalized[key] = normalizeMatterValue(value);
  }
  return normalized;
}

/**
 * Converts YAML parser-specific values such as dates while preserving nested structures.
 */
function normalizeMatterValue(value: unknown): unknown {
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (Array.isArray(value)) {
    return value.map((item) => normalizeMatterValue(item));
  }
  if (typeof value === "object" && value !== null) {
    const normalized: Record<string, unknown> = {};
    for (const [key, nestedValue] of Object.entries(value)) {
      normalized[key] = normalizeMatterValue(nestedValue);
    }
    return normalized;
  }
  return value;
}

/**
 * Extracts raw root-level system timestamp values before YAML coerces them into Date objects.
 */
function extractRawSystemTimestamps(rawMatter: string): Record<string, string> {
  const timestamps: Record<string, string> = {};
  for (const line of rawMatter.split("\n")) {
    const match = /^(createdAt|updatedAt|trashedAt):\s*(.+?)\s*$/.exec(line);
    if (match === null) {
      continue;
    }

    const key = match[1];
    const value = match[2];
    if (key === undefined || value === undefined) {
      continue;
    }
    if (value !== "null") {
      timestamps[key] = unquoteYamlScalar(value);
    }
  }
  return timestamps;
}

/**
 * Removes simple YAML scalar quotes from preserved timestamp strings.
 */
function unquoteYamlScalar(value: string): string {
  if ((value.startsWith("'") && value.endsWith("'")) || (value.startsWith('"') && value.endsWith('"'))) {
    return value.slice(1, -1);
  }
  return value;
}
