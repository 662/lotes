import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
} from "../components/sidebar"
import { Folder, Files, ImageMinus, Trash2, Hash, FolderOpen } from "lucide-react"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../components/collapsible"
import { LibraryNode, LibraryProps } from "./types"
import { Skeleton } from "../components/skeleton"

export const Library = ({ allNotesCount, assetsCount, trashCount, directories, tags, onFilter }: LibraryProps) => {
  return (
    <Sidebar>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <span>Lotes</span>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton onClick={() => onFilter({ type: "all" })}>
                  <Files />
                  All Notes
                </SidebarMenuButton>
                <CountBadge count={allNotesCount} />
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton onClick={() => onFilter({ type: "assets" })}>
                  <ImageMinus />
                  Assets
                </SidebarMenuButton>
                <CountBadge count={assetsCount} />
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton onClick={() => onFilter({ type: "trash" })}>
                  <Trash2 />
                  Trash
                </SidebarMenuButton>
                <CountBadge count={trashCount} />
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <Directories directories={directories} onFilter={onFilter} />

        <Tags tags={tags} onFilter={onFilter} />
      </SidebarContent>
      <SidebarFooter />
    </Sidebar>
  )
}

const Tags = ({ tags, onFilter }: { tags: LibraryNode[] | null; onFilter: LibraryProps["onFilter"] }) => {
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
                <SidebarMenuButton size="sm" onClick={() => onFilter({ type: "tag", tag: tag.name })}>
                  <Hash />
                  {tag.name}
                </SidebarMenuButton>
                <SidebarMenuBadge>3</SidebarMenuBadge>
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

const Directories = ({ directories, onFilter }: { directories: LibraryNode[] | null; onFilter: LibraryProps["onFilter"] }) => {
  return (
    <SidebarGroup>
      <SidebarGroupLabel>Directories</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {!directories ? (
            <LibrarySkeleton />
          ) : directories.length ? (
            directories.map((dir) => <DirectoryTree key={dir.key} item={dir} onFilter={onFilter} />)
          ) : (
            <div className="p-2 text-xs text-gray-400">No directories found</div>
          )}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}
function DirectoryTree({ item, onFilter }: { item: LibraryNode; onFilter: LibraryProps["onFilter"] }) {
  return (
    <SidebarMenuItem>
      <Collapsible>
        <CollapsibleTrigger
          render={(props, state) => (
            <SidebarMenuButton {...props} onClick={() => onFilter({ type: "directory", folder: item.key })}>
              {state.open ? <FolderOpen /> : <Folder />}
              {item.name}
            </SidebarMenuButton>
          )}
        />
        <SidebarMenuBadge>{item.count}</SidebarMenuBadge>
        <CollapsibleContent>
          {item.children && item.children.length && (
            <SidebarMenuSub>
              {item.children.map((subItem, index) => (
                <DirectoryTree key={index} item={subItem} onFilter={onFilter} />
              ))}
            </SidebarMenuSub>
          )}
        </CollapsibleContent>
      </Collapsible>
    </SidebarMenuItem>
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
