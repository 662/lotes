import { SidebarProvider, SidebarTrigger } from "../components/sidebar"
import { Library } from "./library"
import { Files } from "./files"
import { LotesSidebarProps } from "./types"

export const LotesSidebar = (props: LotesSidebarProps) => {
  return (
    <SidebarProvider useMobileSheet={false} autoCollapseBreakpoint={420}>
      <Library
        activeNode={props.activeNode}
        allNotesCount={props.allNotesCount}
        assetsCount={props.allNotesCount}
        trashCount={props.trashCount}
        directories={props.directories}
        tags={props.tags}
        onNodeClick={props.onNodeClick}
      />
      <Files
        lactiveLibraryNode={props.activeNode}
        onCreateFile={props.onCreateFile}
        onNoteClick={props.onNoteClick}
        onSearchChange={props.onSearchChange}
        onSortChange={props.onSortChange}
        searchKeyword={props.searchKeyword}
        sortBy={props.sortBy}
      />
    </SidebarProvider>
  )
}
