import { LotesError } from "../errors.js"
import { nowLocalTimestamp } from "../ports/clock.js"
import type { FileEntry } from "../ports/file-system.js"
import {
  dirname,
  isHiddenOrInternalDirectory,
  isInsideDirectory,
  isMarkdownPath,
  joinProjectPath,
  joinRelativePath,
  normalizeRelativePath,
  titleFromNotePath,
} from "../path.js"
import type { LotesProject } from "../project/types.js"
import { compareTimestamps } from "../timestamp.js"
import { extractCustomMeta, extractMarkdownExcerpt, parseMarkdown, serializeMarkdown } from "./markdown.js"
import type {
  CreateNoteInput,
  ListNotesOptions,
  NoteDocument,
  NoteIndexEntry,
  NoteMeta,
  NoteMetaPatch,
  NoteSummary,
  ParsedMarkdown,
  SearchNotesOptions,
} from "./types.js"
import { isNoteSystemMetaField } from "./types.js"

/**
 * Returns note summaries from the project index, filtered by active, trashed, or all status.
 */
export async function listNotes(project: LotesProject, options: ListNotesOptions = {}): Promise<NoteSummary[]> {
  const index = await ensureNoteIndex(project)
  const status = options.status ?? "active"
  const notes = [...index.values()].map((entry) => entry.summary)

  return notes
    .filter((note) => {
      if (status === "all") {
        return true
      }
      if (status === "trashed") {
        return note.trashedAt !== null
      }
      return note.trashedAt === null
    })
    .sort(compareNoteSummaries)
}

/**
 * Rebuilds the in-memory note index from project files and returns the default active list.
 */
export async function refreshNotes(project: LotesProject): Promise<NoteSummary[]> {
  project.indexes.notes = await buildNoteIndex(project)
  return listNotes(project)
}

/**
 * Reads a full Markdown note document on demand.
 */
export async function readNote(project: LotesProject, notePath: string): Promise<NoteDocument> {
  const path = normalizeNotePath(notePath)
  const parsed = await readParsedNote(project, path)
  return documentFromParsed(path, parsed)
}

/**
 * Creates a Markdown note with completed Lotes system frontmatter.
 */
export async function createNote(project: LotesProject, input: CreateNoteInput): Promise<NoteDocument> {
  const path = normalizeNotePath(input.path)
  const absolutePath = joinProjectPath(project.rootPath, path)

  if ((await project.fs.exists(absolutePath)) && input.overwrite !== true) {
    throw new LotesError("NOTE_ALREADY_EXISTS", `Note already exists: ${path}`)
  }

  assertUserMetaPatch(input.meta ?? {})
  const now = nowLocalTimestamp(project.clock)
  const meta = completeMeta({ ...(input.meta ?? {}), createdAt: now, updatedAt: now, trashedAt: null }, now, true)
  const body = input.body ?? ""

  await ensureParentDirectory(project, path)
  await project.fs.writeFile(absolutePath, serializeMarkdown(meta, body))
  invalidateNotes(project)

  return readNote(project, path)
}

/**
 * Updates note frontmatter, preserves body content, and refreshes `updatedAt`.
 */
export async function updateNoteMeta(project: LotesProject, notePath: string, patch: NoteMetaPatch): Promise<NoteDocument> {
  assertUserMetaPatch(patch)
  return writeNoteMeta(project, notePath, patch, nowLocalTimestamp(project.clock))
}

/**
 * Updates note frontmatter without forcing `updatedAt` to the current time.
 */
export async function updateNoteFrontmatter(project: LotesProject, notePath: string, patch: NoteMetaPatch): Promise<NoteDocument> {
  assertUserMetaPatch(patch)
  return writeNoteFrontmatter(project, notePath, patch, nowLocalTimestamp(project.clock))
}

/**
 * Removes one user-defined frontmatter field and refreshes `updatedAt`.
 */
export async function removeNoteCustomField(project: LotesProject, notePath: string, key: string): Promise<NoteDocument> {
  if (isNoteSystemMetaField(key)) {
    throw new LotesError("NOTE_META_READONLY", `Cannot remove a system metadata field: ${key}`)
  }

  const path = normalizeNotePath(notePath)
  const timestamp = nowLocalTimestamp(project.clock)
  const parsed = await readParsedNote(project, path)
  const current = completeMeta(parsed.frontmatter, timestamp, false)
  const remaining = { ...current }
  delete remaining[key]
  const next = completeMeta({ ...remaining, updatedAt: timestamp }, timestamp, false)

  await project.fs.writeFile(joinProjectPath(project.rootPath, path), serializeMarkdown(next, parsed.body))
  invalidateNotes(project)

  return readNote(project, path)
}

/**
 * Applies a metadata patch using a caller-provided timestamp for all write-time fields.
 */
async function writeNoteMeta(project: LotesProject, notePath: string, patch: NoteMetaPatch, timestamp: string): Promise<NoteDocument> {
  const path = normalizeNotePath(notePath)
  const parsed = await readParsedNote(project, path)
  const current = completeMeta(parsed.frontmatter, timestamp, false)
  const next = completeMeta({ ...current, ...patch, updatedAt: timestamp }, timestamp, false)

  await project.fs.writeFile(joinProjectPath(project.rootPath, path), serializeMarkdown(next, parsed.body))
  invalidateNotes(project)

  return readNote(project, path)
}

async function writeNoteFrontmatter(project: LotesProject, notePath: string, patch: NoteMetaPatch, timestamp: string): Promise<NoteDocument> {
  const path = normalizeNotePath(notePath)
  const parsed = await readParsedNote(project, path)
  const current = completeMeta(parsed.frontmatter, timestamp, false)
  const next = completeMeta({ ...current, ...patch }, timestamp, false)

  await project.fs.writeFile(joinProjectPath(project.rootPath, path), serializeMarkdown(next, parsed.body))
  invalidateNotes(project)

  return readNote(project, path)
}

/**
 * Moves a note into Trash by setting `trashedAt` to the current time.
 */
export async function trashNote(project: LotesProject, notePath: string): Promise<NoteDocument> {
  const timestamp = nowLocalTimestamp(project.clock)
  return writeNoteMeta(project, notePath, { trashedAt: timestamp }, timestamp)
}

/**
 * Restores a note from Trash by clearing `trashedAt`.
 */
export async function restoreNote(project: LotesProject, notePath: string): Promise<NoteDocument> {
  const timestamp = nowLocalTimestamp(project.clock)
  return writeNoteMeta(project, notePath, { trashedAt: null }, timestamp)
}

/**
 * Physically removes a Markdown note after verifying it is already in Trash.
 */
export async function deleteNotePermanently(project: LotesProject, notePath: string): Promise<void> {
  const path = normalizeNotePath(notePath)
  const document = await readNote(project, path)
  if (document.summary.trashedAt === null) {
    throw new LotesError("NOTE_NOT_TRASHED", `Note must be in Trash before permanent deletion: ${path}`)
  }

  await project.fs.removeFile(joinProjectPath(project.rootPath, path))
  invalidateNotes(project)
}

/**
 * Searches note summaries by title, folder, and tags within the selected note status scope.
 */
export async function searchNotes(project: LotesProject, options: SearchNotesOptions): Promise<NoteSummary[]> {
  const query = options.query.trim().toLowerCase()
  if (query === "") {
    return listNotes(project, options)
  }

  const notes = await listNotes(project, options)
  return notes.filter((note) => {
    return note.title.toLowerCase().includes(query) || note.folder.toLowerCase().includes(query) || note.tags.some((tag) => tag.toLowerCase().includes(query))
  })
}

/**
 * Returns the current note index, building it lazily when needed.
 */
async function ensureNoteIndex(project: LotesProject): Promise<Map<string, NoteIndexEntry>> {
  if (project.indexes.notes === null) {
    project.indexes.notes = await buildNoteIndex(project)
  }
  return project.indexes.notes
}

/**
 * Builds a note index by scanning Markdown files and parsing only frontmatter-level metadata.
 */
async function buildNoteIndex(project: LotesProject): Promise<Map<string, NoteIndexEntry>> {
  const index = new Map<string, NoteIndexEntry>()
  await scanDirectory(project, "", index)
  return index
}

/**
 * Recursively scans a project directory and adds Markdown notes to the provided index.
 */
async function scanDirectory(project: LotesProject, directory: string, index: Map<string, NoteIndexEntry>): Promise<void> {
  const absoluteDirectory = joinProjectPath(project.rootPath, directory)
  const entries = await project.fs.readDir(absoluteDirectory)

  for (const entry of entries) {
    const path = joinRelativePath(directory, entry.name)
    if (shouldSkipEntry(project, path, entry)) {
      continue
    }

    if (entry.type === "directory") {
      await scanDirectory(project, path, index)
      continue
    }

    if (isMarkdownPath(path)) {
      const parsed = await readParsedNote(project, path)
      index.set(path, {
        summary: summaryFromParsed(path, parsed),
        ...(entry.size === undefined ? {} : { size: entry.size }),
        ...(entry.mtimeMs === undefined ? {} : { mtimeMs: entry.mtimeMs }),
      })
    }
  }
}

/**
 * Decides whether a filesystem entry should be excluded from note indexing.
 */
function shouldSkipEntry(project: LotesProject, path: string, entry: FileEntry): boolean {
  if (isInsideDirectory(path, project.config.assetsDir)) {
    return true
  }
  if (entry.type === "directory" && isHiddenOrInternalDirectory(entry.name)) {
    return true
  }
  return false
}

/**
 * Reads and parses a note file, raising a Lotes error if it does not exist.
 */
async function readParsedNote(project: LotesProject, path: string): Promise<ParsedMarkdown> {
  const absolutePath = joinProjectPath(project.rootPath, path)
  if (!(await project.fs.exists(absolutePath))) {
    throw new LotesError("NOTE_NOT_FOUND", `Note not found: ${path}`)
  }
  return parseMarkdown(await project.fs.readFile(absolutePath))
}

/**
 * Converts parsed Markdown into the public note document shape.
 */
function documentFromParsed(path: string, parsed: ParsedMarkdown): NoteDocument {
  const frontmatter = completeMeta(parsed.frontmatter, "", false)
  return {
    summary: summaryFromParsed(path, parsed),
    body: parsed.body,
    frontmatter: frontmatter as NoteMeta & Record<string, unknown>,
  }
}

/**
 * Converts parsed Markdown frontmatter into a lightweight note summary.
 */
function summaryFromParsed(path: string, parsed: ParsedMarkdown): NoteSummary {
  const meta = completeMeta(parsed.frontmatter, "", false)
  return {
    path,
    title: titleFromNotePath(path),
    folder: dirname(path),
    tags: meta.tags,
    excerpt: extractMarkdownExcerpt(parsed.body),
    createdAt: meta.createdAt,
    updatedAt: meta.updatedAt,
    trashedAt: meta.trashedAt,
  }
}

/**
 * Normalizes system metadata while preserving custom frontmatter fields.
 */
function completeMeta(source: Record<string, unknown>, now: string, forCreateOrWrite: boolean): Record<string, unknown> & NoteMeta {
  const tags = Array.isArray(source.tags) ? source.tags.filter((tag): tag is string => typeof tag === "string") : []
  const createdAt = typeof source.createdAt === "string" && source.createdAt !== "" ? source.createdAt : now
  const updatedAt = forCreateOrWrite || typeof source.updatedAt !== "string" || source.updatedAt === "" ? now : source.updatedAt
  const trashedAt = typeof source.trashedAt === "string" ? source.trashedAt : null
  const custom = extractCustomMeta(source)

  return {
    ...custom,
    tags,
    createdAt,
    updatedAt,
    trashedAt,
  } as Record<string, unknown> & NoteMeta
}

/** Rejects system-managed fields that callers must change through dedicated operations. */
function assertUserMetaPatch(patch: NoteMetaPatch): void {
  for (const key of Object.keys(patch)) {
    if (key !== "tags" && isNoteSystemMetaField(key)) {
      throw new LotesError("NOTE_META_READONLY", `Cannot directly update a system-managed metadata field: ${key}`)
    }
  }
}

/**
 * Ensures the parent directory for a project-relative note path exists.
 */
async function ensureParentDirectory(project: LotesProject, path: string): Promise<void> {
  const folder = dirname(path)
  if (folder !== "") {
    await project.fs.mkdir(joinProjectPath(project.rootPath, folder))
  }
}

/**
 * Validates and normalizes a project-relative Markdown note path.
 */
function normalizeNotePath(path: string): string {
  const normalized = normalizeRelativePath(path)
  if (!isMarkdownPath(normalized)) {
    throw new LotesError("PATH_INVALID", `Note path must end with .md: ${path}`)
  }
  return normalized
}

/**
 * Marks the in-memory note index stale so the next list operation rebuilds it.
 */
function invalidateNotes(project: LotesProject): void {
  project.indexes.notes = null
}

/**
 * Orders notes by most recently created first, then by path for deterministic output.
 */
function compareNoteSummaries(a: NoteSummary, b: NoteSummary): number {
  const created = compareTimestamps(a.createdAt, b.createdAt, "desc")
  if (created !== 0) {
    return created
  }
  return a.path.localeCompare(b.path)
}
