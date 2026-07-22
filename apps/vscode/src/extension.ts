import * as vscode from "vscode";

import { LibraryViewProvider } from "./providers/library-view-provider.js";
import { MetaViewProvider } from "./providers/meta-view-provider.js";
import { LotesWorkspace } from "./services/lotes-workspace.js";

export function activate(context: vscode.ExtensionContext) {
  const workspace = new LotesWorkspace(context);
  const libraryProvider = new LibraryViewProvider(context.extensionUri, workspace);
  const metaProvider = new MetaViewProvider(context.extensionUri, workspace);

  context.subscriptions.push(
    workspace,
    vscode.window.registerWebviewViewProvider("lotes.library", libraryProvider),
    vscode.window.registerWebviewViewProvider("lotes.meta", metaProvider),
    vscode.commands.registerCommand("lotes.initProject", async () => {
      await workspace.initProject();
    }),
    vscode.commands.registerCommand("lotes.refresh", async () => {
      await workspace.refresh();
    }),
    vscode.commands.registerCommand("lotes.createNote", async () => {
      await workspace.createNoteFromCommand();
    }),
  );

  void workspace.load();
}

export function deactivate() {}
