import * as vscode from "vscode"

export async function confirmDestructiveAction(message: string, detail: string, action: string): Promise<boolean> {
  const selected = await vscode.window.showWarningMessage(message, { modal: true, detail }, action)
  return selected === action
}
