/** Frontmatter fields owned by Lotes rather than user-defined schemas. */
export const NOTE_SYSTEM_META_FIELDS = ["tags", "createdAt", "updatedAt", "trashedAt"] as const

export type NoteSystemMetaField = (typeof NOTE_SYSTEM_META_FIELDS)[number]

/** Returns whether a frontmatter key is reserved for Lotes system metadata. */
export function isNoteSystemMetaField(key: string): key is NoteSystemMetaField {
  return (NOTE_SYSTEM_META_FIELDS as readonly string[]).includes(key)
}

/**
 * System metadata managed by Lotes in Markdown frontmatter.
 */
export interface NoteMeta {
  /** User-visible tags associated with the note. */
  tags: string[]

  /** Timestamp string for when the note was created. */
  createdAt: string

  /** Timestamp string for the last Lotes-managed metadata update. */
  updatedAt: string

  /** Trash timestamp string, or `null` when the note is active. */
  trashedAt: string | null
}

/**
 * Lightweight note data used by library lists, filters, and navigation.
 */
export interface NoteSummary {
  /** Project-relative Markdown file path and stable note identity. */
  path: string

  /** Note title derived from the Markdown file name. */
  title: string

  /** Plain-text excerpt derived from the first non-heading body paragraph. */
  excerpt: string

  /** Project-relative parent folder, or an empty string for root notes. */
  folder: string

  /** Tags copied from system frontmatter. */
  tags: string[]

  /** Timestamp string for when the note was created. */
  createdAt: string

  /** Timestamp string for the last Lotes-managed metadata update. */
  updatedAt: string

  /** Trash timestamp string, or `null` when the note is active. */
  trashedAt: string | null
}

/**
 * Full note document loaded only when a note is opened or edited.
 */
export interface NoteDocument {
  /** Lightweight note summary derived from path and frontmatter. */
  summary: NoteSummary

  /** Markdown body without the leading frontmatter block. */
  body: string

  /** Complete frontmatter including Lotes system fields and custom fields. */
  frontmatter: NoteMeta & Record<string, unknown>
}

/**
 * Internal note index entry used to support current memory indexes and future cache validation.
 */
export interface NoteIndexEntry {
  /** Public summary exposed to app-level note lists. */
  summary: NoteSummary

  /** Optional file size hint supplied by the filesystem adapter. */
  size?: number

  /** Optional file modification time hint supplied by the filesystem adapter. */
  mtimeMs?: number
}

/**
 * Status scope used when listing or searching notes.
 */
export type NoteListStatus =
  /** Active notes with `trashedAt === null`. */
  | "active"
  /** Notes currently in Trash with `trashedAt !== null`. */
  | "trashed"
  /** Active and trashed notes together. */
  | "all"

/**
 * Options controlling note listing behavior.
 */
export interface ListNotesOptions {
  /** Status scope to list; defaults to active notes. */
  status?: NoteListStatus
}

/**
 * Input used to create a new Markdown note.
 */
export interface CreateNoteInput {
  /** Project-relative Markdown file path for the new note. */
  path: string

  /** Markdown body to write after frontmatter; defaults to an empty string. */
  body?: string

  /** Initial tags and custom frontmatter fields. Timestamps and Trash state are assigned by Lotes. */
  meta?: { tags?: string[] } & Record<string, unknown>

  /** Whether to replace an existing note at the same path. */
  overwrite?: boolean
}

/**
 * User-editable metadata patch applied to an existing note frontmatter block.
 * Timestamps and Trash state must be changed through their dedicated operations.
 */
export type NoteMetaPatch = { tags?: string[] } & Record<string, unknown>

/**
 * Options controlling note summary search behavior.
 */
export interface SearchNotesOptions extends ListNotesOptions {
  /** Case-insensitive query matched against title, folder, and tags. */
  query: string
}

/**
 * Parsed Markdown representation used internally by note services.
 */
export interface ParsedMarkdown {
  /** Parsed frontmatter key-value pairs, or an empty object when absent. */
  frontmatter: Record<string, unknown>

  /** Markdown body content without frontmatter. */
  body: string
}
