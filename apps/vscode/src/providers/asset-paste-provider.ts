import * as path from "node:path"

import * as vscode from "vscode"

import { createAssetMarkdownLink } from "../services/asset-links.js"
import type { LotesWorkspace, PastedAssetInput } from "../services/lotes-workspace.js"

export const assetPasteKind = vscode.DocumentDropOrPasteEditKind.Empty.append("markdown", "link", "lotes-asset")

class LotesAssetPasteEdit extends vscode.DocumentPasteEdit {
  constructor(
    readonly notePath: string,
    readonly files: readonly PastedAssetInput[]
  ) {
    super("", files.length === 1 ? "Import as Lotes asset" : `Import ${files.length} files as Lotes assets`, assetPasteKind)
  }
}

export class AssetPasteProvider implements vscode.DocumentPasteEditProvider<LotesAssetPasteEdit> {
  constructor(private readonly workspace: LotesWorkspace) {}

  async provideDocumentPasteEdits(
    document: vscode.TextDocument,
    _ranges: readonly vscode.Range[],
    dataTransfer: vscode.DataTransfer,
    context: vscode.DocumentPasteEditContext,
    token: vscode.CancellationToken
  ): Promise<LotesAssetPasteEdit[] | undefined> {
    const notePath = this.workspace.getManagedNotePath(document.uri)
    if (!notePath || (context.only && !assetPasteKind.intersects(context.only))) {
      return undefined
    }

    const seen = new Set<vscode.DataTransferItem>()
    const files: PastedAssetInput[] = []
    let index = 0
    for (const [mediaType, item] of dataTransfer) {
      const file = item.asFile()
      if (!file || seen.has(item) || token.isCancellationRequested) {
        continue
      }
      seen.add(item)
      files.push({
        name: normalizePastedFilename(file.name, mediaType, index),
        bytes: await file.data(),
      })
      index += 1
    }

    return files.length > 0 ? [new LotesAssetPasteEdit(notePath, files)] : undefined
  }

  async resolveDocumentPasteEdit(edit: LotesAssetPasteEdit, token: vscode.CancellationToken): Promise<LotesAssetPasteEdit | undefined> {
    if (token.isCancellationRequested) {
      return undefined
    }
    const imported = await this.workspace.importPastedAssets(edit.files)
    edit.insertText = imported
      .map((asset) => createAssetMarkdownLink(edit.notePath, asset.path, asset.name, asset.mediaType))
      .join("\n")
    return edit
  }
}

function normalizePastedFilename(filename: string, mediaType: string, index: number): string {
  const name = path.basename(filename.trim()) || `pasted-asset-${Date.now()}-${index + 1}`
  if (path.extname(name)) {
    return name
  }

  const extension = extensionForMediaType(mediaType)
  return extension ? `${name}.${extension}` : name
}

function extensionForMediaType(mediaType: string): string | null {
  switch (mediaType.toLowerCase()) {
    case "image/avif":
      return "avif"
    case "image/gif":
      return "gif"
    case "image/jpeg":
      return "jpg"
    case "image/png":
      return "png"
    case "image/svg+xml":
      return "svg"
    case "image/webp":
      return "webp"
    case "application/pdf":
      return "pdf"
    case "text/plain":
      return "txt"
    default:
      return null
  }
}
