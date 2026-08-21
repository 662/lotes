import { Meta } from "@lotes/ui/lotes/meta"
import { StrictMode, useEffect, useState } from "react"
import { createRoot } from "react-dom/client"

import type { HostToWebviewMessage } from "../shared/protocol"
import { getVscodeApi } from "../shared/vscode-api"
import "../shared/styles.css"

type MetaState = Extract<HostToWebviewMessage, { type: "meta:state" }>["state"]

const initialState: MetaState = {
  note: null,
  fields: [],
  tags: [],
  projectLoaded: false,
  status: "loading",
  readonly: true,
}

function App() {
  const [state, setState] = useState<MetaState>(initialState)

  useEffect(() => {
    const onMessage = (event: MessageEvent<HostToWebviewMessage>) => {
      if (event.data.type === "meta:state") {
        setState(event.data.state)
      }
    }

    window.addEventListener("message", onMessage)
    getVscodeApi().postMessage({ type: "webview:ready" })
    return () => window.removeEventListener("message", onMessage)
  }, [])

  const vscode = getVscodeApi()
  return (
    <Meta
      key={state.note?.path ?? "empty"}
      {...state}
      onTagsChange={(tags) => state.note && vscode.postMessage({ type: "meta:update-tags", path: state.note.path, tags })}
      onFieldChange={(key, value) => state.note && vscode.postMessage({ type: "meta:update-field", path: state.note.path, key, value })}
      onFieldRemove={(key) => state.note && vscode.postMessage({ type: "meta:remove-field", path: state.note.path, key })}
      onTrash={() => state.note && vscode.postMessage({ type: "meta:trash", path: state.note.path })}
      onRestore={() => state.note && vscode.postMessage({ type: "meta:restore", path: state.note.path })}
      onDeletePermanently={() => state.note && vscode.postMessage({ type: "meta:delete-permanently", path: state.note.path })}
      onRefresh={() => vscode.postMessage({ type: "refresh" })}
    />
  )
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
