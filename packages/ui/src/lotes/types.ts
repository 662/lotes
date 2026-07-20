export type FilesNote = {
  title: string
  summary: string
  createdAt: string
  updatedAt: string
  tags: string[]
}

export type LibraryNode = {
  key: string
  name: string
  count: number
  icon?: React.ReactNode
  children?: LibraryNode[]
}

export type LibraryProps = {
  activeNode: LibraryNode
  allNotesCount: number
  assetsCount: number
  trashCount: number
  directories: LibraryNode[]
  tags: LibraryNode[]
  onNodeClick: (node: LibraryNode) => void
}

export type SortBy = "createAtDesc" | "createAtAsc" | "updateAtDesc" | "updateAtAsc" | "titleDesc" | "titleAsc"

export type FilesProps = {
  lactiveLibraryNode: LibraryNode
  notes?: FilesNote[]
  sortBy: SortBy
  onSortChange: (sortBy: string) => void
  searchKeyword: string
  onSearchChange: (keyword: string) => void
  onCreateFile: () => void
  onNoteClick: (note: FilesNote) => void
}

export type LotesSidebarProps = LibraryProps & Omit<FilesProps, "lactiveLibraryNode">

export type MetaInfo = {
  created: string
  modified: string
  words: number
  size: number
}
