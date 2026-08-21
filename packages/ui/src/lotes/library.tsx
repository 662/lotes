import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarInput,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
} from "../components/sidebar"
import { Folder, Files, ImageMinus, Trash2, Hash, FolderOpen, FolderPlus, Pencil, Plus } from "lucide-react"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../components/collapsible"
import { LibraryNode, LibraryProps } from "./types"
import { Skeleton } from "../components/skeleton"
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "../components/context-menu"
import { KeyboardEvent, useEffect, useRef, useState } from "react"

type DirectoryOperation = { type: "create"; parent: string | null } | { type: "rename"; path: string; currentName: string }

export const Library = ({
  allNotesCount,
  assetsCount,
  trashCount,
  directories,
  tags,
  filter,
  onFilter,
  onCreateDirectory,
  onRenameDirectory,
}: LibraryProps) => {
  const [directoryOperation, setDirectoryOperation] = useState<DirectoryOperation | null>(null)

  const submitDirectoryOperation = (operation: DirectoryOperation, name: string) => {
    setDirectoryOperation(null)
    if (operation.type === "create") {
      onCreateDirectory(operation.parent, name)
    } else {
      onRenameDirectory(operation.path, name)
    }
  }

  return (
    <Sidebar>
      {/* <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <span>Lotes</span>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader> */}
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton isActive={filter.type === "all"} onClick={() => onFilter({ type: "all" })}>
                  <Files />
                  All Notes
                </SidebarMenuButton>
                <CountBadge count={allNotesCount} />
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton isActive={filter.type === "assets"} onClick={() => onFilter({ type: "assets" })}>
                  <ImageMinus />
                  Assets
                </SidebarMenuButton>
                <CountBadge count={assetsCount} />
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton isActive={filter.type === "trash"} onClick={() => onFilter({ type: "trash" })}>
                  <Trash2 />
                  Trash
                </SidebarMenuButton>
                <CountBadge count={trashCount} />
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <Directories
          directories={directories}
          filter={filter}
          operation={directoryOperation}
          onFilter={onFilter}
          onOperation={setDirectoryOperation}
          onSubmit={submitDirectoryOperation}
          onCancel={() => setDirectoryOperation(null)}
        />

        <Tags tags={tags} filter={filter} onFilter={onFilter} />
      </SidebarContent>
      <SidebarFooter />
    </Sidebar>
  )
}

const Tags = ({ tags, filter, onFilter }: { tags: LibraryNode[] | null; filter: LibraryProps["filter"]; onFilter: LibraryProps["onFilter"] }) => {
  return (
    <SidebarGroup>
      <SidebarGroupLabel>Tags</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {!tags ? (
            <LibrarySkeleton />
          ) : tags.length ? (
            tags.map((tag) => (
              <SidebarMenuItem key={tag.name}>
                <SidebarMenuButton
                  className="h-6"
                  size="sm"
                  isActive={filter.type === "tag" && filter.tag === tag.name}
                  onClick={() => onFilter({ type: "tag", tag: tag.name })}
                >
                  <Hash />
                  {tag.name}
                </SidebarMenuButton>
                <SidebarMenuBadge>{tag.count}</SidebarMenuBadge>
              </SidebarMenuItem>
            ))
          ) : (
            <div className="p-2 text-xs text-gray-400">No tags found</div>
          )}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}

const Directories = ({
  directories,
  filter,
  operation,
  onFilter,
  onOperation,
  onSubmit,
  onCancel,
}: {
  directories: LibraryNode[] | null
  filter: LibraryProps["filter"]
  operation: DirectoryOperation | null
  onFilter: LibraryProps["onFilter"]
  onOperation: (operation: DirectoryOperation) => void
  onSubmit: (operation: DirectoryOperation, name: string) => void
  onCancel: () => void
}) => {
  const isCreatingRoot = operation?.type === "create" && operation.parent === null

  return (
    <SidebarGroup>
      <SidebarGroupLabel>Directories</SidebarGroupLabel>
      <SidebarGroupAction aria-label="Add directory" title="Add directory" onClick={() => onOperation({ type: "create", parent: null })}>
        <Plus className="text-sidebar-foreground/60" />
      </SidebarGroupAction>
      <SidebarGroupContent>
        <SidebarMenu>
          {isCreatingRoot && (
            <SidebarMenuItem>
              <DirectoryInput operation={operation} onSubmit={onSubmit} onCancel={onCancel} />
            </SidebarMenuItem>
          )}
          {!directories ? (
            <LibrarySkeleton />
          ) : directories.length ? (
            directories.map((dir) => (
              <DirectoryTree
                key={dir.key}
                item={dir}
                filter={filter}
                defaultOpen
                operation={operation}
                onFilter={onFilter}
                onOperation={onOperation}
                onSubmit={onSubmit}
                onCancel={onCancel}
              />
            ))
          ) : !isCreatingRoot ? (
            <SidebarMenuItem>
              <div className="p-2 text-xs text-gray-400">No directories found</div>
            </SidebarMenuItem>
          ) : null}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}
function DirectoryTree({
  item,
  filter,
  defaultOpen = false,
  operation,
  onFilter,
  onOperation,
  onSubmit,
  onCancel,
}: {
  item: LibraryNode
  filter: LibraryProps["filter"]
  defaultOpen?: boolean
  operation: DirectoryOperation | null
  onFilter: LibraryProps["onFilter"]
  onOperation: (operation: DirectoryOperation) => void
  onSubmit: (operation: DirectoryOperation, name: string) => void
  onCancel: () => void
}) {
  const [open, setOpen] = useState(defaultOpen)
  const isRenaming = operation?.type === "rename" && operation.path === item.key
  const isCreatingChild = operation?.type === "create" && operation.parent === item.key

  return (
    <SidebarMenuItem>
      <Collapsible open={open} onOpenChange={setOpen}>
        {isRenaming ? (
          <DirectoryInput operation={operation} onSubmit={onSubmit} onCancel={onCancel} />
        ) : (
          <ContextMenu>
            <ContextMenuTrigger render={<div />}>
              <CollapsibleTrigger
                render={(props, state) => (
                  <SidebarMenuButton
                    {...props}
                    isActive={filter.type === "directory" && filter.folder === item.key}
                    onClick={(event) => {
                      props.onClick?.(event)
                      onFilter({ type: "directory", folder: item.key })
                    }}
                  >
                    {state.open ? <FolderOpen /> : <Folder />}
                    {item.name}
                  </SidebarMenuButton>
                )}
              />
              <SidebarMenuBadge>{item.count}</SidebarMenuBadge>
            </ContextMenuTrigger>
            <ContextMenuContent>
              <ContextMenuItem
                onClick={() => {
                  setOpen(true)
                  onOperation({ type: "create", parent: item.key })
                }}
              >
                <FolderPlus />
                Add subdirectory
              </ContextMenuItem>
              <ContextMenuItem onClick={() => onOperation({ type: "rename", path: item.key, currentName: item.name })}>
                <Pencil />
                Rename
              </ContextMenuItem>
            </ContextMenuContent>
          </ContextMenu>
        )}
        <CollapsibleContent>
          {(isCreatingChild || (item.children && item.children.length > 0)) && (
            <SidebarMenuSub>
              {isCreatingChild && (
                <SidebarMenuItem>
                  <DirectoryInput operation={operation} onSubmit={onSubmit} onCancel={onCancel} />
                </SidebarMenuItem>
              )}
              {item.children?.map((subItem) => (
                <DirectoryTree
                  key={subItem.key}
                  item={subItem}
                  filter={filter}
                  operation={operation}
                  onFilter={onFilter}
                  onOperation={onOperation}
                  onSubmit={onSubmit}
                  onCancel={onCancel}
                />
              ))}
            </SidebarMenuSub>
          )}
        </CollapsibleContent>
      </Collapsible>
    </SidebarMenuItem>
  )
}

function DirectoryInput({
  operation,
  onSubmit,
  onCancel,
}: {
  operation: DirectoryOperation
  onSubmit: (operation: DirectoryOperation, name: string) => void
  onCancel: () => void
}) {
  const initialName = operation.type === "rename" ? operation.currentName : ""
  const [name, setName] = useState(initialName)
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
    const value = name.trim()
    finished.current = true
    if (value) {
      onSubmit(operation, value)
    } else {
      onCancel()
    }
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
    <SidebarMenuButton render={<div />}>
      <Folder />
      <SidebarInput
        ref={input}
        aria-label={operation.type === "rename" ? "Rename directory" : "Directory name"}
        value={name}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={submit}
        placeholder="Directory name"
        className="h-6 text-xs"
      />
    </SidebarMenuButton>
  )
}

const CountBadge = ({ count }: { count: number }) => {
  return count > 0 ? <SidebarMenuBadge>{count}</SidebarMenuBadge> : null
}

const LibrarySkeleton = () => (
  <>
    <SidebarMenuItem>
      <SidebarMenuButton>
        <Skeleton className="h-3 w-full" />
      </SidebarMenuButton>
    </SidebarMenuItem>
    <SidebarMenuItem>
      <SidebarMenuButton>
        <Skeleton className="h-3 w-full" />
      </SidebarMenuButton>
    </SidebarMenuItem>
    <SidebarMenuItem>
      <SidebarMenuButton>
        <Skeleton className="h-3 w-full" />
      </SidebarMenuButton>
    </SidebarMenuItem>
    <SidebarMenuItem>
      <SidebarMenuButton>
        <Skeleton className="h-3 w-full" />
      </SidebarMenuButton>
    </SidebarMenuItem>
  </>
)
