import type { AssetSummary, NoteSummary } from "@lotes/core"

export type LibraryNode = {
  key: string
  name: string
  count: number
  children: LibraryNode[] | null
}

export type LibraryFilter =
  | { type: "all"; query?: string }
  | { type: "trash"; query?: string }
  | { type: "assets"; query?: string }
  | { type: "directory"; query?: string; folder: string }
  | { type: "tag"; query?: string; tag: string }

export type LibraryProps = {
  allNotesCount: number
  assetsCount: number
  trashCount: number
  directories: LibraryNode[] | null
  tags: LibraryNode[] | null
  filter: LibraryFilter
  onFilter: (filter: LibraryFilter) => void
  onCreateDirectory: (parent: string | null, name: string) => void
  onRenameDirectory: (path: string, name: string) => void
}

export type LibrarySort = "createAtDesc" | "createAtAsc" | "updateAtDesc" | "updateAtAsc" | "titleDesc" | "titleAsc"

export type AssetImportData = {
  name: string
  bytes: number[]
}

export type LibraryFilesProps = {
  notes: NoteSummary[] | null
  assets: AssetSummary[]
  selectedNotePath: string | null
  sort: LibrarySort
  filter: LibraryFilter
  onSort: (sort: LibrarySort) => void
  onFilter: (filter: LibraryFilter) => void
  onCreateNote: (note: { title: string; folder: string | null; tags: string[] | null }) => void
  onNoteClick: (note: NoteSummary) => void
  onRenameNote: (path: string, title: string) => void
  onTrashNote: (path: string) => void
  onRestoreNote: (path: string) => void
  onDeleteNotePermanently: (path: string) => void
  onImportAssets: () => void
  onImportAssetData: (files: AssetImportData[]) => void
  onAssetClick: (asset: AssetSummary) => void
  onRenameAsset: (path: string, name: string) => void
  onCopyAssetPath: (path: string) => void
  onDeleteAssetPermanently: (path: string) => void
}

export type LotesSidebarProps = LibraryProps & LibraryFilesProps

export type MetaFieldKind = "string" | "number" | "boolean" | "enum" | "string-array" | "json"

export type MetaField = {
  key: string
  label: string
  kind: MetaFieldKind
  source: "schema" | "external"
  value?: unknown
  required: boolean
  description?: string
  enumValues?: Array<string | number>
  minimum?: number
  maximum?: number
  integer?: boolean
  minLength?: number
  maxLength?: number
  pattern?: string
}

export type MetaNote = {
  path: string
  title: string
  tags: string[]
  createdAt: string
  updatedAt: string
  trashedAt: string | null
  words: number
  size: number
}

export type MetaProps = {
  projectLoaded: boolean
  note: MetaNote | null
  fields: MetaField[]
  tags: string[]
  status: "idle" | "loading" | "error"
  errorMessage?: string
  readonly: boolean
  readonlyReason?: string
  savingKey?: string
  onTagsChange: (tags: string[]) => void
  onFieldChange: (key: string, value: unknown) => void
  onFieldRemove: (key: string) => void
  onTrash: () => void
  onRestore: () => void
  onDeletePermanently: () => void
  onRefresh: () => void
}
