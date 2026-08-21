import { LotesSidebar } from "@lotes/ui/lotes/lotes-sidebar"
import { StrictMode, useEffect, useState } from "react"
import { createRoot } from "react-dom/client"

import type { HostToWebviewMessage } from "../shared/protocol"
import { getVscodeApi } from "../shared/vscode-api"
import "../shared/styles.css"
import type { AssetImportData, LibraryFilter, LibrarySort } from "@lotes/ui/lotes/types"

type LibraryState = Extract<HostToWebviewMessage, { type: "library:state" }>["state"]

const initialState: LibraryState = {
  allNotesCount: 0,
  assetsCount: 0,
  trashCount: 0,
  directories: null,
  tags: null,
  filter: { type: "all" },

  selectedNotePath: null,
  notes: [],
  assets: [],
  sort: "createAtDesc",
}

function App() {
  const [state, setState] = useState<LibraryState>(initialState)

  useEffect(() => {
    const onMessage = (event: MessageEvent<HostToWebviewMessage>) => {
      if (event.data.type === "library:state") {
        setState(event.data.state)
      }
    }

    window.addEventListener("message", onMessage)
    getVscodeApi().postMessage({ type: "webview:ready" })
    return () => window.removeEventListener("message", onMessage)
  }, [])

  return (
    <LotesSidebar
      allNotesCount={state.allNotesCount}
      assetsCount={state.assetsCount}
      trashCount={state.trashCount}
      directories={state.directories}
      tags={state.tags}
      notes={state.notes}
      assets={state.assets}
      selectedNotePath={state.selectedNotePath}
      filter={state.filter}
      sort={state.sort}
      onNoteClick={(note) => getVscodeApi().postMessage({ type: "notes:open", path: note.path })}
      onFilter={(filter: LibraryFilter) => getVscodeApi().postMessage({ type: "library:filter", filter })}
      onCreateNote={(node) => getVscodeApi().postMessage({ type: "notes:create", title: node.title, folder: node.folder, tags: node.tags })}
      onRenameNote={(path, title) => getVscodeApi().postMessage({ type: "notes:rename", path, title })}
      onTrashNote={(path) => getVscodeApi().postMessage({ type: "notes:trash", path })}
      onRestoreNote={(path) => getVscodeApi().postMessage({ type: "notes:restore", path })}
      onDeleteNotePermanently={(path) => getVscodeApi().postMessage({ type: "notes:delete-permanently", path })}
      onImportAssets={() => getVscodeApi().postMessage({ type: "assets:import" })}
      onImportAssetData={(files: AssetImportData[]) => getVscodeApi().postMessage({ type: "assets:import-data", files })}
      onAssetClick={(asset) => getVscodeApi().postMessage({ type: "assets:open", path: asset.path })}
      onRenameAsset={(path, name) => getVscodeApi().postMessage({ type: "assets:rename", path, name })}
      onCopyAssetPath={(path) => getVscodeApi().postMessage({ type: "assets:copy-path", path })}
      onDeleteAssetPermanently={(path) => getVscodeApi().postMessage({ type: "assets:delete-permanently", path })}
      onCreateDirectory={(parent, name) => getVscodeApi().postMessage({ type: "directories:create", parent, name })}
      onRenameDirectory={(path, name) => getVscodeApi().postMessage({ type: "directories:rename", path, name })}
      onSort={(sort: LibrarySort) => getVscodeApi().postMessage({ type: "library:sort", sort })}
    />
  )
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
