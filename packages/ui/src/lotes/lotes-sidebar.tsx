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
        assetsCount={props.allNotesCount}
        trashCount={props.trashCount}
        directories={props.directories}
        tags={props.tags}
        onFilter={props.onFilter}
      />
      <Files
        notes={props.notes}
        filter={props.filter}
        onCreateNote={props.onCreateNote}
        onNoteClick={props.onNoteClick}
        onFilter={props.onFilter}
        onSort={props.onSort}
        sort={props.sort}
      />
    </SidebarProvider>
  )
}
