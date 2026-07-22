import * as vscode from "vscode"

import type { WebviewToHostMessage } from "../protocol.js"
import type { LotesWorkspace } from "../services/lotes-workspace.js"
import { createWebviewHtml } from "../services/webview-html.js"

export class LibraryViewProvider implements vscode.WebviewViewProvider {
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
    webviewView.webview.html = createWebviewHtml(webviewView.webview, this.extensionUri, "library")

    webviewView.webview.onDidReceiveMessage((message: WebviewToHostMessage) => {
      void this.handleMessage(message)
    })

    this.workspace.onDidChange(() => this.postState())
    this.postState()
  }

  private postState() {
    void this.view?.webview.postMessage({ type: "library:state", state: this.workspace.getLibraryState() })
  }

  private async handleMessage(message: WebviewToHostMessage) {
    switch (message.type) {
      case "webview:ready":
        this.postState()
        break
      case "library:filter":
        await this.workspace.selectFilter(message.filter)
        break
      case "notes:create":
        await this.workspace.createNote(message)
        break
      case "notes:open":
        await this.workspace.openNote(message.path)
        break
      case "refresh":
        await this.workspace.refresh()
        break
      default:
        break
    }
  }
}
