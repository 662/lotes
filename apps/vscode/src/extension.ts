import * as vscode from "vscode";

import { LibraryViewProvider } from "./providers/library-view-provider.js";
import { AssetPasteProvider, assetPasteKind } from "./providers/asset-paste-provider.js";
import { MetaViewProvider } from "./providers/meta-view-provider.js";
import { LotesWorkspace } from "./services/lotes-workspace.js";

export function activate(context: vscode.ExtensionContext) {
  const workspace = new LotesWorkspace(context);
  const libraryProvider = new LibraryViewProvider(context.extensionUri, workspace);
  const metaProvider = new MetaViewProvider(context.extensionUri, workspace);
  void vscode.commands.executeCommand("setContext", "lotes.libraryFilter", "all");

  context.subscriptions.push(
    workspace,
    vscode.window.registerWebviewViewProvider("lotes.library", libraryProvider),
    vscode.window.registerWebviewViewProvider("lotes.meta", metaProvider),
    vscode.languages.registerDocumentPasteEditProvider(
      { language: "markdown", scheme: "file" },
      new AssetPasteProvider(workspace),
      { providedPasteEditKinds: [assetPasteKind], pasteMimeTypes: ["files"] },
    ),
    vscode.commands.registerCommand("lotes.initProject", async () => {
      await workspace.initProject();
    }),
    vscode.commands.registerCommand("lotes.refresh", async () => {
      await vscode.window.withProgress(
        { location: vscode.ProgressLocation.Window, title: "Lotes: Refreshing" },
        () => workspace.refresh(),
      );
    }),
    vscode.commands.registerCommand("lotes.createNote", async () => {
      await workspace.createNoteFromCommand();
    }),
    vscode.commands.registerCommand("lotes.importAssets", async () => {
      await workspace.importAssetsFromPicker();
    }),
  );

  void workspace.load();
}

export function deactivate() {}
