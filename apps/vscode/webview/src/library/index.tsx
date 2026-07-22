import { LotesSidebar } from "@lotes/ui/lotes/lotes-sidebar"
import { StrictMode, useEffect, useState } from "react"
import { createRoot } from "react-dom/client"

import type { HostToWebviewMessage } from "../shared/protocol"
import { getVscodeApi } from "../shared/vscode-api"
import "../shared/styles.css"
import { LibraryFilter } from "@lotes/ui/lotes/types"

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
  sort: "updateAtDesc",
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
      filter={state.filter}
      sort={state.sort}
      {...(state.selectedNotePath === undefined ? {} : { selectedNotePath: state.selectedNotePath })}
      onNoteClick={(note) => getVscodeApi().postMessage({ type: "notes:open", path: note.path })}
      onFilter={(filter: LibraryFilter) => getVscodeApi().postMessage({ type: "library:filter", filter })}
      onCreateNote={(node) => getVscodeApi().postMessage({ type: "notes:create", title: node.title, folder: node.folder, tags: node.tags })}
      onSort={() => {}}
    />
  )
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
