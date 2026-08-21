import React from "react"
import { SidebarTrigger } from "../components/sidebar"
import { Plus, Search } from "lucide-react"
import { Button } from "../components/button"
import { SortMenu } from "./sort-menu"
import { SearchInput } from "./search"
import { Notes } from "./notes"
import { Assets } from "./assets"
import { LibraryFilesProps, LibraryFilter } from "./types"

export const Files = ({
  notes,
  assets,
  selectedNotePath,
  filter,
  sort,
  onSort,
  onFilter,
  onCreateNote,
  onNoteClick,
  onRenameNote,
  onTrashNote,
  onRestoreNote,
  onDeleteNotePermanently,
  onImportAssets,
  onImportAssetData,
  onAssetClick,
  onRenameAsset,
  onCopyAssetPath,
  onDeleteAssetPermanently,
}: LibraryFilesProps) => {
  const [showSearch, setShowSearch] = React.useState(false)
  const [isCreating, setIsCreating] = React.useState(false)
  const title = getTitle(filter)
  const canCreate = filter.type !== "trash" && filter.type !== "assets"

  const onCreate = () => {
    setIsCreating(true)
  }

  const onSubmitCreate = (title: string) => {
    setIsCreating(false)
    const folder = filter.type === "directory" ? filter.folder : null
    const tag = filter.type === "tag" ? filter.tag : null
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
          {filter.type !== "assets" && <SortMenu sortBy={sort} onSortChange={onSort} />}
          <Button variant="ghost" size="icon-lg" onClick={() => setShowSearch(!showSearch)}>
            <Search size={16} />
            <span className="sr-only">Toggle Search</span>
          </Button>
          {(canCreate || filter.type === "assets") && (
            <Button variant="ghost" size="icon-lg" onClick={filter.type === "assets" ? onImportAssets : onCreate}>
              <Plus size={16} />
              <span className="sr-only">{filter.type === "assets" ? "Import assets" : "New File"}</span>
            </Button>
          )}
        </div>
      </div>
      {showSearch && <SearchInput defaultValue={filter.query} onSearch={(keyword: string) => onFilter({ ...filter, query: keyword })} />}
      <div className="w-full">
        {filter.type === "assets" ? (
          <Assets
            assets={assets}
            onImportAssets={onImportAssets}
            onImportAssetData={onImportAssetData}
            onAssetClick={onAssetClick}
            onRenameAsset={onRenameAsset}
            onCopyAssetPath={onCopyAssetPath}
            onDeleteAssetPermanently={onDeleteAssetPermanently}
          />
        ) : (
          <Notes
            notes={notes}
            selectedNotePath={selectedNotePath}
            filter={filter}
            isCreating={isCreating}
            onCreate={onCreate}
            onSubmitCreate={onSubmitCreate}
            onCancelCreate={() => setIsCreating(false)}
            onNoteClick={onNoteClick}
            onRenameNote={onRenameNote}
            onTrashNote={onTrashNote}
            onRestoreNote={onRestoreNote}
            onDeleteNotePermanently={onDeleteNotePermanently}
          />
        )}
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
