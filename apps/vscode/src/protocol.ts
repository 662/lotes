import { LibraryProps, LibraryFilesProps, LibraryFilter, MetaProps, type AssetImportData, type LibrarySort } from "@lotes/ui/lotes/types.js"

export type LibraryState = Omit<
  LibraryProps & LibraryFilesProps,
  | "onNoteClick"
  | "onSort"
  | "onFilter"
  | "onCreateNote"
  | "onRenameNote"
  | "onTrashNote"
  | "onRestoreNote"
  | "onDeleteNotePermanently"
  | "onImportAssets"
  | "onImportAssetData"
  | "onAssetClick"
  | "onRenameAsset"
  | "onCopyAssetPath"
  | "onDeleteAssetPermanently"
  | "onCreateDirectory"
  | "onRenameDirectory"
> & {
  selectedNotePath: string | null
}

export type MetaState = Omit<MetaProps, "onTagsChange" | "onFieldChange" | "onFieldRemove" | "onTrash" | "onRestore" | "onDeletePermanently" | "onRefresh">

export type HostToWebviewMessage = { type: "library:state"; state: LibraryState } | { type: "meta:state"; state: MetaState }

export type WebviewToHostMessage =
  | { type: "webview:ready" }
  | { type: "library:filter"; filter: LibraryFilter }
  | { type: "library:sort"; sort: LibrarySort }
  | { type: "notes:create"; title: string; folder: string | null; tags: string[] | null }
  | { type: "notes:open"; path: string }
  | { type: "notes:rename"; path: string; title: string }
  | { type: "notes:trash"; path: string }
  | { type: "notes:restore"; path: string }
  | { type: "notes:delete-permanently"; path: string }
  | { type: "assets:import" }
  | { type: "assets:import-data"; files: AssetImportData[] }
  | { type: "assets:open"; path: string }
  | { type: "assets:rename"; path: string; name: string }
  | { type: "assets:copy-path"; path: string }
  | { type: "assets:delete-permanently"; path: string }
  | { type: "directories:create"; parent: string | null; name: string }
  | { type: "directories:rename"; path: string; name: string }
  | { type: "meta:update-tags"; path: string; tags: string[] }
  | { type: "meta:update-field"; path: string; key: string; value: unknown }
  | { type: "meta:remove-field"; path: string; key: string }
  | { type: "meta:trash"; path: string }
  | { type: "meta:restore"; path: string }
  | { type: "meta:delete-permanently"; path: string }
  | { type: "refresh" }
