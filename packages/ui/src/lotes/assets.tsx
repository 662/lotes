import { useRef, useState, type DragEvent, type KeyboardEvent } from "react"
import type { AssetSummary } from "@lotes/core"
import { Archive, Clipboard, File, FileAudio, FileCode2, FileImage, FileText, FileVideo, Pencil, Plus, Trash2, Upload } from "lucide-react"

import { Button } from "../components/button"
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "../components/context-menu"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "../components/empty"
import { Input } from "../components/input"
import type { AssetImportData, LibraryFilesProps } from "./types"

type AssetsProps = Pick<
  LibraryFilesProps,
  "assets" | "onImportAssets" | "onImportAssetData" | "onAssetClick" | "onRenameAsset" | "onCopyAssetPath" | "onDeleteAssetPermanently"
>

export const Assets = ({
  assets,
  onImportAssets,
  onImportAssetData,
  onAssetClick,
  onRenameAsset,
  onCopyAssetPath,
  onDeleteAssetPermanently,
}: AssetsProps) => {
  const [renameTarget, setRenameTarget] = useState<AssetSummary | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const dragDepth = useRef(0)

  const handleDrop = async (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    dragDepth.current = 0
    setIsDragging(false)
    const files = Array.from(event.dataTransfer.files)
    if (files.length === 0) return

    try {
      const imported: AssetImportData[] = await Promise.all(
        files.map(async (file) => ({ name: file.name, bytes: Array.from(new Uint8Array(await file.arrayBuffer())) }))
      )
      setError(null)
      onImportAssetData(imported)
    } catch {
      setError("Could not read the dropped files.")
    }
  }

  return (
    <div
      className="relative min-h-40"
      aria-label="Assets. Drop files here to import."
      onDragEnter={(event) => {
        event.preventDefault()
        dragDepth.current += 1
        if (event.dataTransfer.types.includes("Files")) setIsDragging(true)
      }}
      onDragOver={(event) => {
        event.preventDefault()
        event.dataTransfer.dropEffect = "copy"
      }}
      onDragLeave={() => {
        dragDepth.current -= 1
        if (dragDepth.current <= 0) {
          dragDepth.current = 0
          setIsDragging(false)
        }
      }}
      onDrop={handleDrop}
    >
      {error && (
        <div role="alert" className="border-b px-3 py-2 text-xs text-destructive">
          {error}
        </div>
      )}

      {assets.length === 0 ? (
        <Empty className="py-16">
          <EmptyHeader>
            <EmptyMedia variant="icon"><Upload /></EmptyMedia>
            <EmptyTitle>No assets found</EmptyTitle>
            <EmptyDescription>Import files or drop them here.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={onImportAssets}>
              <Plus />
              Import assets
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        assets.map((asset) => {
          const isRenaming = renameTarget?.path === asset.path
          const content = isRenaming ? (
            <AssetNameInput
              asset={asset}
              onSubmit={(name) => {
                setRenameTarget(null)
                onRenameAsset(asset.path, name)
              }}
              onCancel={() => setRenameTarget(null)}
            />
          ) : (
            <>
              <AssetIcon name={asset.name} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{asset.name}</span>
                {asset.folder && <span className="block truncate text-xs text-muted-foreground">{asset.folder}</span>}
              </span>
            </>
          )

          return isRenaming ? (
            <div key={asset.path} className="flex min-h-12 w-full items-center gap-2 border-b px-3 py-2 text-sm">
              {content}
            </div>
          ) : (
            <ContextMenu key={asset.path}>
              <ContextMenuTrigger
                render={
                  <a
                    href="#"
                    className="flex min-h-12 w-full items-center gap-2 border-b px-3 py-2 text-sm hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                    onClick={(event) => {
                      event.preventDefault()
                      onAssetClick(asset)
                    }}
                  />
                }
              >
                {content}
              </ContextMenuTrigger>
              <ContextMenuContent>
                <ContextMenuItem onClick={() => setRenameTarget(asset)}>
                  <Pencil />
                  Rename
                </ContextMenuItem>
                <ContextMenuItem onClick={() => onCopyAssetPath(asset.path)}>
                  <Clipboard />
                  Copy Path
                </ContextMenuItem>
                <ContextMenuItem variant="destructive" onClick={() => onDeleteAssetPermanently(asset.path)}>
                  <Trash2 />
                  Delete permanently
                </ContextMenuItem>
              </ContextMenuContent>
            </ContextMenu>
          )
        })
      )}

      {isDragging && (
        <div className="pointer-events-none absolute inset-1 z-10 flex items-center justify-center rounded-md border-2 border-dashed border-primary bg-background/90" role="status">
          <span className="flex items-center gap-2 text-sm font-medium"><Upload className="size-4" />Drop files to import</span>
        </div>
      )}

    </div>
  )
}

function AssetNameInput({ asset, onSubmit, onCancel }: { asset: AssetSummary; onSubmit: (name: string) => void; onCancel: () => void }) {
  const [name, setName] = useState(asset.name)
  const finished = useRef(false)

  const submit = () => {
    if (finished.current) return
    finished.current = true
    const value = name.trim()
    if (value && value !== asset.name) onSubmit(value)
    else onCancel()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault()
      submit()
    } else if (event.key === "Escape") {
      event.preventDefault()
      finished.current = true
      onCancel()
    }
  }

  return (
    <Input
      autoFocus
      aria-label="Rename asset"
      value={name}
      onChange={(event) => setName(event.target.value)}
      onKeyDown={handleKeyDown}
      onBlur={submit}
      className="h-7 text-sm"
    />
  )
}

function AssetIcon({ name }: { name: string }) {
  const extension = name.split(".").pop()?.toLowerCase()
  const className = "size-4 shrink-0 text-muted-foreground"

  if (["png", "jpg", "jpeg", "gif", "webp", "svg", "avif", "ico"].includes(extension ?? "")) return <FileImage className={className} />
  if (["mp3", "wav", "ogg", "m4a", "flac", "aac"].includes(extension ?? "")) return <FileAudio className={className} />
  if (["mp4", "webm", "mov", "avi", "mkv"].includes(extension ?? "")) return <FileVideo className={className} />
  if (["zip", "tar", "gz", "rar", "7z"].includes(extension ?? "")) return <Archive className={className} />
  if (["js", "jsx", "ts", "tsx", "json", "html", "css", "xml", "yaml", "yml"].includes(extension ?? "")) return <FileCode2 className={className} />
  if (["txt", "md", "pdf", "doc", "docx", "rtf"].includes(extension ?? "")) return <FileText className={className} />
  return <File className={className} />
}
