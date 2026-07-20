import { FilesNote } from "./types"
import { Skeleton } from "../components/skeleton"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "../components/empty"
import { FolderSearch, Plus } from "lucide-react"
import { Button } from "../components/button"
import { Badge } from "../components/badge"

export const Notes = ({
  notes,
  onCreateFile,
  onNoteClick,
}: {
  notes?: FilesNote[]
  onCreateFile: () => void
  onNoteClick: (note: FilesNote) => void
}) => {
  return !notes ? (
    <>
      {Array.from({ length: 10 }).map((_, index) => (
        <NoteSkeleton key={index} />
      ))}
    </>
  ) : notes.length === 0 ? (
    <Empty className="py-16">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <FolderSearch />
        </EmptyMedia>
        <EmptyTitle>No notes found</EmptyTitle>
        <EmptyDescription>
          Create a note to start building your collection.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button onClick={onCreateFile}>
          <Plus />
          New File
        </Button>
      </EmptyContent>
    </Empty>
  ) : (
    notes.map((note) => (
      <a
        href="#"
        key={note.title}
        className="flex w-full flex-col items-start gap-2 border-b p-4 text-sm leading-tight whitespace-nowrap hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        onClick={(event) => {
          event.preventDefault()
          onNoteClick?.(note)
        }}
      >
        <span className="font-medium">{note.title}</span>
        <span className="line-clamp-2 text-xs whitespace-break-spaces">
          {note.summary}
        </span>
        <div className="flex w-full items-center gap-2">
          <span className="flex gap-1">
            {note.tags.map((tag) => (
              <Badge className="font-light" variant="secondary">
                {tag}
              </Badge>
            ))}
          </span>
          <span className="ml-auto text-xs">{note.updatedAt}</span>
        </div>
      </a>
    ))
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

const NoteEmpty = ({ onCreateFile }: { onCreateFile: () => void }) => (
  <Empty className="py-16">
    <EmptyHeader>
      <EmptyMedia variant="icon">
        <FolderSearch />
      </EmptyMedia>
      <EmptyTitle>No notes found</EmptyTitle>
      <EmptyDescription>
        Create a note to start building your collection.
      </EmptyDescription>
    </EmptyHeader>
    <EmptyContent>
      <Button onClick={onCreateFile}>
        <Plus />
        New File
      </Button>
    </EmptyContent>
  </Empty>
)
