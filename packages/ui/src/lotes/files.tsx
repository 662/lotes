import React from "react"
import { SidebarTrigger } from "../components/sidebar"
import { Plus, Search } from "lucide-react"
import { Button } from "../components/button"
import { SortMenu } from "./sort-menu"
import { SearchInput } from "./search"
import { Notes } from "./notes"
import { FilesProps } from "./types"

export const Files = ({
  title,
  notes,
  sortBy,
  onSortChange,
  searchKeyword,
  onSearchChange,
  onCreateFile,
  onNoteClick,
}: FilesProps) => {
  const [showSearch, setShowSearch] = React.useState(false)

  return (
    <div className="flex-1">
      <div className="flex items-center justify-between gap-2 border-b px-2 py-2">
        <div className="flex items-center gap-1">
          <SidebarTrigger size="icon-lg" />
          {title}
        </div>
        <div className="flex items-center gap-1">
          <SortMenu sortBy={sortBy} onSortChange={onSortChange} />
          <Button
            variant="ghost"
            size="icon-lg"
            onClick={() => setShowSearch(!showSearch)}
          >
            <Search size={16} />
            <span className="sr-only">Toggle Search</span>
          </Button>
          <Button variant="ghost" size="icon-lg" onClick={onCreateFile}>
            <Plus size={16} />
            <span className="sr-only">New File</span>
          </Button>
        </div>
      </div>
      {showSearch && (
        <SearchInput defaultValue={searchKeyword} onSearch={onSearchChange} />
      )}
      <div className="w-full">
        <Notes
          notes={notes}
          onCreateFile={onCreateFile}
          onNoteClick={onNoteClick}
        />
      </div>
    </div>
  )
}
