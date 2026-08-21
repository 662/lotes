import matter from "gray-matter";
import { NOTE_SYSTEM_META_FIELDS, type ParsedMarkdown } from "./types.js";

const systemFields = new Set<string>(NOTE_SYSTEM_META_FIELDS);
const excerptMaxLength = 200;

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
 * Extracts the first non-heading prose block as plain text for note lists.
 */
export function extractMarkdownExcerpt(body: string): string {
  const lines = body.replaceAll("\r\n", "\n").replaceAll("\r", "\n").split("\n");

  for (let index = 0; index < lines.length; ) {
    const line = lines[index] ?? "";
    const nextLine = lines[index + 1] ?? "";

    if (line.trim() === "" || isMarkdownHeading(line) || isThematicBreak(line)) {
      index += 1;
      continue;
    }
    if (isSetextUnderline(nextLine)) {
      index += 2;
      continue;
    }
    if (isFence(line)) {
      index = skipFencedBlock(lines, index);
      continue;
    }
    if (/^(?: {4}|\t)/.test(line)) {
      index += 1;
      continue;
    }

    const paragraph: string[] = [];
    while (index < lines.length) {
      const paragraphLine = lines[index] ?? "";
      if (
        paragraphLine.trim() === "" ||
        isMarkdownHeading(paragraphLine) ||
        isThematicBreak(paragraphLine) ||
        isFence(paragraphLine)
      ) {
        break;
      }
      paragraph.push(paragraphLine);
      index += 1;
    }

    const excerpt = markdownBlockToPlainText(paragraph);
    if (excerpt !== "") {
      return Array.from(excerpt).slice(0, excerptMaxLength).join("");
    }
  }

  return "";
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
  for (const key of NOTE_SYSTEM_META_FIELDS) {
    if (Object.hasOwn(frontmatter, key)) {
      ordered[key] = frontmatter[key];
    }
  }
  for (const key of Object.keys(frontmatter).filter((key) => !systemFields.has(key)).sort()) {
    ordered[key] = frontmatter[key];
  }
  return ordered;
}

function isMarkdownHeading(line: string): boolean {
  return /^ {0,3}#{1,6}(?:[ \t]+|$)/.test(line);
}

function isSetextUnderline(line: string): boolean {
  return /^ {0,3}(?:=+|-+)[ \t]*$/.test(line);
}

function isThematicBreak(line: string): boolean {
  return /^ {0,3}(?:(?:\*[ \t]*){3,}|(?:_[ \t]*){3,}|(?:-[ \t]*){3,})$/.test(line);
}

function isFence(line: string): boolean {
  return /^ {0,3}(?:`{3,}|~{3,})/.test(line);
}

function skipFencedBlock(lines: string[], startIndex: number): number {
  const opening = /^ {0,3}(`{3,}|~{3,})/.exec(lines[startIndex] ?? "");
  if (opening === null) {
    return startIndex + 1;
  }

  const marker = opening[1]?.[0];
  const minimumLength = opening[1]?.length ?? 3;
  let index = startIndex + 1;
  while (index < lines.length) {
    const closing = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(lines[index] ?? "");
    if (closing?.[1]?.[0] === marker && closing[1].length >= minimumLength) {
      return index + 1;
    }
    index += 1;
  }
  return index;
}

function markdownBlockToPlainText(lines: string[]): string {
  return lines
    .map((line) =>
      line
        .replace(/^ {0,3}(?:>\s*)+/, "")
        .replace(/^ {0,3}(?:[-+*]|\d+[.)])\s+/, "")
        .replace(/^\[[ xX]\]\s+/, ""),
    )
    .join(" ")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/!\[([^\]]*)\]\[[^\]]*\]/g, "$1")
    .replace(/\[([^\]]+)\]\[[^\]]*\]/g, "$1")
    .replace(/`+([^`]*?)`+/g, "$1")
    .replace(/<((?:https?:\/\/|mailto:)[^>]+)>/g, "$1")
    .replace(/<[^>]*>/g, "")
    .replace(/(\*\*|__)(.*?)\1/g, "$2")
    .replace(/(\*|_)(.*?)\1/g, "$2")
    .replace(/~~(.*?)~~/g, "$1")
    .replace(/\\([\\`*{}\[\]()#+\-.!_>~|])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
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
