import { LibraryProps, LibraryFilesProps, LibraryFilter } from "@lotes/ui/lotes/types.js"

export type LibraryState = Omit<LibraryProps & LibraryFilesProps, "onNoteClick" | "onSort" | "onFilter" | "onCreateNote" | "onFilter"> & {
  selectedNotePath: string | null
}

export type MetaState = {}

export type HostToWebviewMessage = { type: "library:state"; state: LibraryState } | { type: "meta:state"; state: MetaState }

export type WebviewToHostMessage =
  | { type: "webview:ready" }
  | { type: "library:filter"; filter: LibraryFilter }
  | { type: "notes:create"; title: string; folder: string | null; tags: string[] | null }
  | { type: "notes:open"; path: string }
  | { type: "refresh" }
