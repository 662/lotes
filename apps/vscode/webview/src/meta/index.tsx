import { Meta } from "@lotes/ui/lotes/meta"
import { StrictMode, useEffect, useState } from "react"
import { createRoot } from "react-dom/client"

import type { HostToWebviewMessage } from "../shared/protocol"
import { getVscodeApi } from "../shared/vscode-api"
import "../shared/styles.css"

type MetaState = Extract<HostToWebviewMessage, { type: "meta:state" }>["state"]

const initialState: MetaState = {
  note: null,
  customFields: [],
  tags: [],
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

  return <Meta />
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
