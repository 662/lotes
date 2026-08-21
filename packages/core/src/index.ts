export { LotesError } from "./errors.js"
export type { LotesErrorCode } from "./errors.js"

export { nowLocalTimestamp } from "./ports/clock.js"
export type { ClockPort } from "./ports/clock.js"
export type { FileEntry, FileSystemPort } from "./ports/file-system.js"
export { compareTimestamps, parseTimestamp } from "./timestamp.js"
export type { TimestampParts, TimestampSortDirection } from "./timestamp.js"

export type { InitProjectInput, LoadProjectInput, LotesConfig, LotesProject } from "./project/types.js"
export { initProject, loadProject } from "./project/service.js"

export type {
  CreateNoteInput,
  ListNotesOptions,
  NoteDocument,
  NoteIndexEntry,
  NoteListStatus,
  NoteMeta,
  NoteMetaPatch,
  NoteSystemMetaField,
  NoteSummary,
  SearchNotesOptions,
} from "./note/types.js"
export { isNoteSystemMetaField, NOTE_SYSTEM_META_FIELDS } from "./note/types.js"
export { parseMarkdown, serializeMarkdown } from "./note/markdown.js"
export {
  createNote,
  deleteNotePermanently,
  listNotes,
  readNote,
  refreshNotes,
  removeNoteCustomField,
  restoreNote,
  searchNotes,
  trashNote,
  updateNoteFrontmatter,
  updateNoteMeta,
} from "./note/service.js"

export type { AssetSummary } from "./asset/types.js"
export { listAssets } from "./asset/service.js"
