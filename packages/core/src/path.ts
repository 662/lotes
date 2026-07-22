import { LotesError } from "./errors.js";

const hiddenOrInternalDirs = new Set([".git", ".lotes"]);

/**
 * Normalizes a host-provided project root path without enforcing project-relative safety rules.
 */
export function normalizeProjectPath(path: string): string {
  const normalized = path.replaceAll("\\", "/").replace(/\/+/g, "/").replace(/\/$/, "");
  return normalized === "" ? "." : normalized;
}

/**
 * Normalizes and validates a required project-relative path.
 */
export function normalizeRelativePath(path: string): string {
  const normalized = path.replaceAll("\\", "/").replace(/\/+/g, "/").replace(/^\.\//, "").replace(/^\/+/, "");
  const parts = normalized.split("/").filter(Boolean);

  if (parts.length === 0) {
    throw new LotesError("PATH_INVALID", "Path must not be empty.");
  }

  if (parts.some((part) => part === "." || part === "..")) {
    throw new LotesError("PATH_INVALID", `Path must stay inside the project: ${path}`);
  }

  return parts.join("/");
}

/**
 * Normalizes an optional project-relative path, allowing an empty result.
 */
export function normalizeOptionalRelativePath(path: string): string {
  const normalized = path.replaceAll("\\", "/").replace(/\/+/g, "/").replace(/^\.\//, "").replace(/^\/+/, "").replace(/\/$/, "");
  if (normalized === "") {
    return "";
  }
  return normalizeRelativePath(normalized);
}

/**
 * Joins a project root path with a safe project-relative path.
 */
export function joinProjectPath(rootPath: string, relativePath: string): string {
  const root = normalizeProjectPath(rootPath);
  const relative = normalizeOptionalRelativePath(relativePath);
  return relative === "" ? root : `${root}/${relative}`;
}

/**
 * Joins two project-relative path segments and validates the result stays relative.
 */
export function joinRelativePath(parent: string, child: string): string {
  const safeChild = normalizeRelativePath(child);
  const safeParent = normalizeOptionalRelativePath(parent);
  return safeParent === "" ? safeChild : `${safeParent}/${safeChild}`;
}

/**
 * Returns the directory part of a project-relative path.
 */
export function dirname(relativePath: string): string {
  const safePath = normalizeRelativePath(relativePath);
  const index = safePath.lastIndexOf("/");
  return index === -1 ? "" : safePath.slice(0, index);
}

/**
 * Returns the file or directory name part of a project-relative path.
 */
export function basename(relativePath: string): string {
  const safePath = normalizeRelativePath(relativePath);
  const index = safePath.lastIndexOf("/");
  return index === -1 ? safePath : safePath.slice(index + 1);
}

/**
 * Derives the note title from a Markdown file path.
 */
export function titleFromNotePath(relativePath: string): string {
  const name = basename(relativePath);
  return name.replace(/\.[^/.]+$/, "");
}

/**
 * Checks whether a path points to a Markdown note file.
 */
export function isMarkdownPath(relativePath: string): boolean {
  return /\.md$/i.test(relativePath);
}

/**
 * Checks whether a directory name should be hidden from note indexing.
 */
export function isHiddenOrInternalDirectory(name: string): boolean {
  return name.startsWith(".") || hiddenOrInternalDirs.has(name);
}

/**
 * Checks whether a project-relative path is inside a project-relative directory.
 */
export function isInsideDirectory(relativePath: string, directory: string): boolean {
  const safePath = normalizeRelativePath(relativePath);
  const safeDirectory = normalizeOptionalRelativePath(directory);
  return safeDirectory !== "" && (safePath === safeDirectory || safePath.startsWith(`${safeDirectory}/`));
}
