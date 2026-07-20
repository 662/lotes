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

export const Library = ({ allNotesCount, assetsCount, trashCount, directories, tags }: LibraryProps) => {
  const generalNodes: LibraryNode[] = [
    { name: "All Notes", key: "all_notes", count: allNotesCount, icon: <Files /> },
    { name: "Assets", key: "assets", count: assetsCount, icon: <ImageMinus /> },
    { name: "Trash", key: "trash", count: trashCount, icon: <Trash2 /> },
  ]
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
              {generalNodes.map((node) => (
                <SidebarMenuItem key={node.key}>
                  <SidebarMenuButton>
                    {node.icon}
                    {node.name}
                  </SidebarMenuButton>
                  <CountBadge count={node.count} />
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <Directories directories={directories} />

        <Tags tags={tags} />
      </SidebarContent>
      <SidebarFooter />
    </Sidebar>
  )
}

const Tags = ({ tags }: { tags: LibraryNode[] }) => {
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
                <SidebarMenuButton size="sm">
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

const Directories = ({ directories }: { directories: LibraryNode[] }) => {
  return (
    <SidebarGroup>
      <SidebarGroupLabel>Directories</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {!directories ? (
            <LibrarySkeleton />
          ) : directories.length ? (
            directories.map((dir) => <DirectoryTree key={dir.key} item={dir} />)
          ) : (
            <div className="p-2 text-xs text-gray-400">No directories found</div>
          )}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}
function DirectoryTree({ item }: { item: LibraryNode }) {
  return (
    <SidebarMenuItem>
      <Collapsible>
        <CollapsibleTrigger
          render={(props, state) => (
            <SidebarMenuButton {...props}>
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
                <DirectoryTree key={index} item={subItem} />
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
