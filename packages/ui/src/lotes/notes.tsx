import { useEffect, useRef, useState, type KeyboardEvent } from "react"
import { FolderSearch, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react"

import { Badge } from "../components/badge"
import { Button } from "../components/button"
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "../components/context-menu"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "../components/empty"
import { Input } from "../components/input"
import { Skeleton } from "../components/skeleton"
import { formatTimestamp } from "./timestamp"
import type { LibraryFilesProps, LibraryFilter } from "./types"

type NoteTitleOperation = { type: "create" } | { type: "rename"; path: string; title: string }
type RenameOperation = Extract<NoteTitleOperation, { type: "rename" }>

type NotesProps = Pick<LibraryFilesProps, "notes" | "selectedNotePath" | "filter" | "onNoteClick" | "onRenameNote" | "onTrashNote" | "onRestoreNote" | "onDeleteNotePermanently"> & {
  isCreating: boolean
  onCreate: () => void
  onSubmitCreate: (title: string) => void
  onCancelCreate: () => void
}

export const Notes = ({
  notes,
  selectedNotePath,
  filter,
  isCreating,
  onCreate,
  onSubmitCreate,
  onCancelCreate,
  onNoteClick,
  onRenameNote,
  onTrashNote,
  onRestoreNote,
  onDeleteNotePermanently,
}: NotesProps) => {
  const [renameOperation, setRenameOperation] = useState<RenameOperation | null>(null)
  const createInput = isCreating ? (
    <div className="flex w-full flex-col items-start gap-2 border-b p-4 text-sm leading-tight whitespace-nowrap">
      <NoteTitleInput operation={{ type: "create" }} onSubmit={onSubmitCreate} onCancel={onCancelCreate} />
    </div>
  ) : null

  if (!notes) {
    return (
      <>
        {createInput}
        {Array.from({ length: 10 }).map((_, index) => (
          <NoteSkeleton key={index} />
        ))}
      </>
    )
  }
  if (notes.length === 0 && !isCreating) {
    return <NoteEmpty filter={filter} onCreate={onCreate} />
  }

  return (
    <>
      {createInput}
      {notes.map((note) => {
        const isRenaming = renameOperation?.path === note.path
        const isActive = selectedNotePath === note.path
        const content = (
          <>
            {isRenaming ? (
              <NoteTitleInput
                operation={renameOperation}
                onSubmit={(title) => {
                  setRenameOperation(null)
                  onRenameNote(note.path, title)
                }}
                onCancel={() => setRenameOperation(null)}
              />
            ) : (
              <span>{note.title}</span>
            )}
            <span className="line-clamp-2 w-full min-w-0 text-xs whitespace-normal [overflow-wrap:anywhere] font-light">{note.excerpt}</span>
            <div className="flex w-full items-center gap-2">
              <span className="flex gap-1">
                {note.tags.map((tag) => (
                  <Badge key={tag} className="font-light" variant="secondary">
                    {tag}
                  </Badge>
                ))}
              </span>
              <span className="ml-auto text-xs font-light">{formatTimestamp(note.updatedAt || note.createdAt)}</span>
            </div>
          </>
        )

        return isRenaming ? (
          <div
            key={note.path}
            data-active={isActive || undefined}
            className="flex w-full flex-col items-start gap-2 border-b p-4 text-sm leading-tight whitespace-nowrap data-active:bg-sidebar-accent data-active:text-sidebar-accent-foreground"
          >
            {content}
          </div>
        ) : (
          <ContextMenu key={note.path}>
            <ContextMenuTrigger
              render={
                <a
                  href="#"
                  aria-current={isActive ? "page" : undefined}
                  data-active={isActive || undefined}
                  className="flex w-full flex-col items-start gap-2 border-b p-4 text-sm leading-tight whitespace-nowrap hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-active:bg-sidebar-accent data-active:text-sidebar-accent-foreground"
                  onClick={(event) => {
                    event.preventDefault()
                    onNoteClick(note)
                  }}
                />
              }
            >
              {content}
            </ContextMenuTrigger>
            <ContextMenuContent>
              {note.trashedAt === null ? (
                <>
                  <ContextMenuItem
                    onClick={() => {
                      onCancelCreate()
                      setRenameOperation({ type: "rename", path: note.path, title: note.title })
                    }}
                  >
                    <Pencil />
                    Rename
                  </ContextMenuItem>
                  <ContextMenuItem variant="destructive" onClick={() => onTrashNote(note.path)}>
                    <Trash2 />
                    Move to Trash
                  </ContextMenuItem>
                </>
              ) : (
                <>
                  <ContextMenuItem onClick={() => onRestoreNote(note.path)}>
                    <RotateCcw />
                    Restore
                  </ContextMenuItem>
                  <ContextMenuItem variant="destructive" onClick={() => onDeleteNotePermanently(note.path)}>
                    <Trash2 />
                    Delete permanently
                  </ContextMenuItem>
                </>
              )}
            </ContextMenuContent>
          </ContextMenu>
        )
      })}

    </>
  )
}

function NoteTitleInput({ operation, onSubmit, onCancel }: { operation: NoteTitleOperation; onSubmit: (title: string) => void; onCancel: () => void }) {
  const [title, setTitle] = useState(operation.type === "rename" ? operation.title : "")
  const finished = useRef(false)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      input.current?.focus()
      if (operation.type === "rename") input.current?.select()
    })
    return () => cancelAnimationFrame(frame)
  }, [operation.type])

  const submit = () => {
    if (finished.current) return
    const value = title.trim()
    finished.current = true
    if (value) onSubmit(value)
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
      ref={input}
      aria-label={operation.type === "rename" ? "Rename note" : "Note title"}
      value={title}
      onChange={(event) => setTitle(event.target.value)}
      onKeyDown={handleKeyDown}
      onBlur={submit}
      className="h-7 text-sm"
    />
  )
}

const NoteSkeleton = () => (
  <div className="flex w-full flex-col items-start gap-2 border-b p-4">
    <Skeleton className="h-4 w-2/5" />
    <Skeleton className="h-3 w-full" />
    <Skeleton className="h-3 w-4/5" />

    <div className="flex w-full justify-between">
      <div className="flex gap-1">
        <Skeleton className="h-3 w-10" />
        <Skeleton className="h-3 w-10" />
      </div>
      <Skeleton className="h-3 w-30" />
    </div>
  </div>
)

const NoteEmpty = ({ filter, onCreate }: { filter: LibraryFilter; onCreate: () => void }) => {
  const isTrash = filter.type === "trash"
  const canCreate = !isTrash && filter.type !== "assets"

  return (
    <Empty className="py-16">
      <EmptyHeader>
        <EmptyMedia variant="icon">{isTrash ? <Trash2 /> : <FolderSearch />}</EmptyMedia>
        <EmptyTitle>{isTrash ? "Trash is empty" : "No notes found"}</EmptyTitle>
        <EmptyDescription>{isTrash ? "Deleted notes will appear here." : "Create a note to start building your collection."}</EmptyDescription>
      </EmptyHeader>
      {canCreate && (
        <EmptyContent>
          <Button onClick={onCreate}>
            <Plus />
            New File
          </Button>
        </EmptyContent>
      )}
    </Empty>
  )
}
