import { SidebarProvider } from "../components/sidebar"
import { Library } from "./library"
import { Files } from "./files"
import { LotesSidebarProps } from "./types"

export const LotesSidebar = (props: LotesSidebarProps) => {
  return (
    <SidebarProvider useMobileSheet={false} autoCollapseBreakpoint={420}>
      <Library
        filter={props.filter}
        allNotesCount={props.allNotesCount}
        assetsCount={props.assetsCount}
        trashCount={props.trashCount}
        directories={props.directories}
        tags={props.tags}
        onFilter={props.onFilter}
        onCreateDirectory={props.onCreateDirectory}
        onRenameDirectory={props.onRenameDirectory}
      />
      <Files
        notes={props.notes}
        assets={props.assets}
        selectedNotePath={props.selectedNotePath}
        filter={props.filter}
        onCreateNote={props.onCreateNote}
        onNoteClick={props.onNoteClick}
        onRenameNote={props.onRenameNote}
        onTrashNote={props.onTrashNote}
        onRestoreNote={props.onRestoreNote}
        onDeleteNotePermanently={props.onDeleteNotePermanently}
        onImportAssets={props.onImportAssets}
        onImportAssetData={props.onImportAssetData}
        onAssetClick={props.onAssetClick}
        onRenameAsset={props.onRenameAsset}
        onCopyAssetPath={props.onCopyAssetPath}
        onDeleteAssetPermanently={props.onDeleteAssetPermanently}
        onFilter={props.onFilter}
        onSort={props.onSort}
        sort={props.sort}
      />
    </SidebarProvider>
  )
}
