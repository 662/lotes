import * as vscode from "vscode"

import type { WebviewToHostMessage } from "../protocol.js"
import type { LotesWorkspace } from "../services/lotes-workspace.js"
import { confirmDestructiveAction } from "../services/confirmation.js"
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

    const workspaceSubscription = this.workspace.onDidChange(() => this.postState())
    webviewView.onDidDispose(() => {
      workspaceSubscription.dispose()
      if (this.view === webviewView) {
        this.view = undefined
      }
    })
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
      case "meta:update-tags":
        await this.workspace.updateSelectedTags(message.tags, message.path)
        break
      case "meta:update-field":
        await this.workspace.updateSelectedCustomField(message.key, message.value, message.path)
        break
      case "meta:remove-field":
        {
          const state = this.workspace.getMetaState()
          const field = state.note?.path === message.path ? state.fields.find((item) => item.key === message.key) : undefined
          if (
            field?.source !== "schema" &&
            !(await confirmDestructiveAction(
              `Delete property "${field?.label ?? message.key}"?`,
              "This property will be removed from the note's frontmatter. This action cannot be undone.",
              "Delete Property"
            ))
          ) {
            break
          }
        }
        await this.workspace.removeSelectedCustomField(message.key, message.path)
        break
      case "meta:trash":
        await this.workspace.trashSelectedNote(message.path)
        break
      case "meta:restore":
        await this.workspace.restoreSelectedNote(message.path)
        break
      case "meta:delete-permanently":
        {
          const note = this.workspace.getMetaState().note
          const confirmed = await confirmDestructiveAction(
            `Delete "${note?.path === message.path ? note.title : message.path}" permanently?`,
            "This note will be deleted from disk. This action cannot be undone.",
            "Delete Note"
          )
          if (confirmed) await this.workspace.deleteSelectedNotePermanently(message.path)
        }
        break
      default:
        break
    }
  }
}
