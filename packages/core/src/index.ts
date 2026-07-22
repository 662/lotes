export { LotesError } from "./errors.js";
export type { LotesErrorCode } from "./errors.js";

export type { ClockPort } from "./ports/clock.js";
export type { FileEntry, FileSystemPort } from "./ports/file-system.js";

export type { InitProjectInput, LoadProjectInput, LotesConfig, LotesProject } from "./project/types.js";
export { initProject, loadProject } from "./project/service.js";

export type {
  CreateNoteInput,
  ListNotesOptions,
  NoteDocument,
  NoteIndexEntry,
  NoteListStatus,
  NoteMeta,
  NoteMetaPatch,
  NoteSummary,
  SearchNotesOptions,
} from "./note/types.js";
export {
  createNote,
  deleteNotePermanently,
  listNotes,
  readNote,
  refreshNotes,
  restoreNote,
  searchNotes,
  trashNote,
  updateNoteFrontmatter,
  updateNoteMeta,
} from "./note/service.js";

export type { AssetSummary } from "./asset/types.js";
export { listAssets } from "./asset/service.js";
