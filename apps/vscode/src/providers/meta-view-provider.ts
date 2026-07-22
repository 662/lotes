import * as vscode from "vscode"

import type { WebviewToHostMessage } from "../protocol.js"
import type { LotesWorkspace } from "../services/lotes-workspace.js"
import { createWebviewHtml } from "../services/webview-html.js"

export class MetaViewProvider implements vscode.WebviewViewProvider {
  private view: vscode.WebviewView | undefined

  constructor(
    private readonly extensionUri: vscode.Uri,
    private readonly workspace: LotesWorkspace
  ) {}

  resolveWebviewView(webviewView: vscode.WebviewView) {
    this.view = webviewView
    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(this.extensionUri, "media", "dist")],
    }
    webviewView.webview.html = createWebviewHtml(webviewView.webview, this.extensionUri, "meta")

    webviewView.webview.onDidReceiveMessage((message: WebviewToHostMessage) => {
      void this.handleMessage(message)
    })

    this.workspace.onDidChange(() => this.postState())
    this.postState()
  }

  private postState() {
    void this.view?.webview.postMessage({ type: "meta:state", state: this.workspace.getMetaState() })
  }

  private async handleMessage(message: WebviewToHostMessage) {
    switch (message.type) {
      case "webview:ready":
        this.postState()
        break
      case "refresh":
        await this.workspace.refresh()
        break
      default:
        break
    }
  }
}
