import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import { ThemeProvider } from "@/components/theme-provider"
import { LotesSidebar } from "@lotes/ui/lotes/lotes-sidebar"
import { Meta } from "@lotes/ui/lotes/meta"

import "@lotes/ui/globals.css"
import type { LotesSidebarProps } from "@lotes/ui/lotes/types"
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@lotes/ui/components/resizable"

const sidebarData: LotesSidebarProps = {
  onCreateFile: () => {},
  onNodeClick: () => {},
  onNoteClick: () => {},
  onSearchChange: () => {},
  onSortChange: () => {},
  searchKeyword: "",
  sortBy: "createAtDesc",
  activeNode: { key: "all_notes", name: "All Notes", count: 32 },
  allNotesCount: 32,
  assetsCount: 12,
  trashCount: 2,
  notes: [],
  directories: [
    {
      key: "/app",
      name: "app",
      count: 3,
      children: [
        { key: "/app/hello", name: "hello", count: 2 },
        { key: "/app/blog", name: "blog", count: 1 },
      ],
    },
    {
      key: "/components",
      name: "components",
      count: 3,
      children: [
        { key: "/components/ui", name: "ui", count: 2 },
        { key: "/components/aaa", name: "aaa", count: 1 },
        { key: "/components/bbb", name: "bbb", count: 1 },
      ],
    },
    { key: "/lib", name: "lib", count: 1 },
    { key: "/public", name: "public", count: 1 },
  ],
  tags: [
    { key: "Important", name: "Important", count: 5 },
    { key: "Work", name: "Work", count: 3 },
    { key: "Personal", name: "Personal", count: 2 },
  ],
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <ResizablePanelGroup orientation="horizontal">
        <ResizablePanel>
          <LotesSidebar {...sidebarData} />
        </ResizablePanel>
        <ResizableHandle />
        <ResizablePanel>Main</ResizablePanel>
        <ResizableHandle />
        <ResizablePanel>
          <Meta />
        </ResizablePanel>
      </ResizablePanelGroup>
    </ThemeProvider>
  </StrictMode>
)
