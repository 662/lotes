import * as vscode from "vscode"

import type { WebviewToHostMessage } from "../protocol.js"
import type { LotesWorkspace } from "../services/lotes-workspace.js"
import { confirmDestructiveAction } from "../services/confirmation.js"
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

    const workspaceSubscription = this.workspace.onDidChange(() => this.postState())
    webviewView.onDidDispose(() => workspaceSubscription.dispose())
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
      case "library:sort":
        this.workspace.selectSort(message.sort)
        break
      case "notes:create":
        await this.workspace.createNote({
          title: message.title,
          ...(message.folder === null ? {} : { folder: message.folder }),
          ...(message.tags === null ? {} : { tags: message.tags }),
        })
        break
      case "notes:open":
        await this.workspace.openNote(message.path)
        break
      case "notes:rename":
        await this.workspace.renameNote(message.path, message.title)
        break
      case "notes:trash":
        await this.workspace.trashNoteFromLibrary(message.path)
        break
      case "notes:restore":
        await this.workspace.restoreNoteFromLibrary(message.path)
        break
      case "notes:delete-permanently":
        {
          const note = this.workspace.getLibraryState().notes?.find((item) => item.path === message.path)
          const confirmed = await confirmDestructiveAction(
            `Delete "${note?.title ?? message.path}" permanently?`,
            "This note will be deleted from disk. This action cannot be undone.",
            "Delete Note"
          )
          if (confirmed) await this.workspace.deleteNotePermanentlyFromLibrary(message.path)
        }
        break
      case "assets:import":
        await this.workspace.importAssetsFromPicker()
        break
      case "assets:import-data":
        await this.workspace.importAssetData(message.files)
        break
      case "assets:open":
        await this.workspace.openAsset(message.path)
        break
      case "assets:rename":
        await this.workspace.renameAsset(message.path, message.name)
        break
      case "assets:copy-path":
        await this.workspace.copyAssetPath(message.path)
        break
      case "assets:delete-permanently":
        {
          const asset = this.workspace.getLibraryState().assets.find((item) => item.path === message.path)
          const confirmed = await confirmDestructiveAction(
            `Delete "${asset?.name ?? message.path}" permanently?`,
            "This asset will be deleted from disk. This action cannot be undone.",
            "Delete Asset"
          )
          if (confirmed) await this.workspace.deleteAssetPermanently(message.path)
        }
        break
      case "directories:create":
        await this.workspace.createDirectory(message.parent, message.name)
        break
      case "directories:rename":
        await this.workspace.renameDirectory(message.path, message.name)
        break
      case "refresh":
        await this.workspace.refresh()
        break
      default:
        break
    }
  }
}
