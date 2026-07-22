import { NoteSummary } from "@lotes/core"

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
}

export type LibrarySort = "createAtDesc" | "createAtAsc" | "updateAtDesc" | "updateAtAsc" | "titleDesc" | "titleAsc"

export type LibraryFilesProps = {
  notes: NoteSummary[] | null
  sort: LibrarySort
  filter: LibraryFilter
  onSort: (sort: LibrarySort) => void
  onFilter: (filter: LibraryFilter) => void
  onCreateNote: (note: { title: string; folder: string | null; tags: string[] | null }) => void
  onNoteClick: (note: NoteSummary) => void
}

export type LotesSidebarProps = LibraryProps & LibraryFilesProps

export type MetaInfo = {
  created: string
  modified: string
  words: number
  size: number
}
