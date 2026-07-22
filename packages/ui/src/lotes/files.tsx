import React from "react"
import { SidebarTrigger } from "../components/sidebar"
import { Plus, Search } from "lucide-react"
import { Button } from "../components/button"
import { SortMenu } from "./sort-menu"
import { SearchInput } from "./search"
import { Notes } from "./notes"
import { LibraryFilesProps, LibraryFilter } from "./types"

export const Files = ({ notes, filter, sort, onSort, onFilter, onCreateNote, onNoteClick }: LibraryFilesProps) => {
  const [showSearch, setShowSearch] = React.useState(false)
  const title = getTitle(filter)

  const coCreate = () => {
    const folder = filter.type === "directory" ? filter.folder : null
    const tag = filter.type === "tag" ? filter.tag : null
    const title = "temp"
    onCreateNote({ title, folder, tags: tag ? [tag] : null })
  }

  return (
    <div className="flex-1">
      <div className="flex items-center justify-between gap-2 border-b px-2 py-2">
        <div className="flex items-center gap-1">
          <SidebarTrigger size="icon-lg" />
          {title}
        </div>
        <div className="flex items-center gap-1">
          <SortMenu sortBy={sort} onSortChange={onSort} />
          <Button variant="ghost" size="icon-lg" onClick={() => setShowSearch(!showSearch)}>
            <Search size={16} />
            <span className="sr-only">Toggle Search</span>
          </Button>
          <Button variant="ghost" size="icon-lg" onClick={coCreate}>
            <Plus size={16} />
            <span className="sr-only">New File</span>
          </Button>
        </div>
      </div>
      {showSearch && <SearchInput defaultValue={filter.query} onSearch={(keyword: string) => onFilter({ ...filter, query: keyword })} />}
      <div className="w-full">
        <Notes notes={notes} coCreate={coCreate} onNoteClick={onNoteClick} />
      </div>
    </div>
  )
}

function getTitle(filter: LibraryFilter): string {
  switch (filter.type) {
    case "all":
      return "All Notes"
    case "trash":
      return "Trash"
    case "assets":
      return "Assets"
    case "directory":
      return filter.folder
    case "tag":
      return filter.tag
    default:
      return "Other"
  }
}
