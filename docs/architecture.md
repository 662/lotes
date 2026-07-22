# Lotes Architecture

本文档描述 Lotes 的全局架构规划。具体 package 的职责、边界和 API 设计见各自 README。

## Package Map

```mermaid
flowchart TB
  subgraph Apps
    VSCode["apps/vscode<br/>VS Code extension"]
    Web["apps/web<br/>future"]
    Desktop["apps/desktop<br/>future"]
    TUI["apps/tui<br/>future"]
  end

  subgraph Packages
    Core["packages/core<br/>Lotes domain and use cases"]
    Node["packages/node<br/>Node file system adapter"]
    UI["packages/ui<br/>Shared React panels"]
  end

  VSCode --> Core
  VSCode --> Node
  VSCode --> UI

  Web --> Core
  Web --> UI
  Desktop --> Core
  Desktop --> Node
  Desktop --> UI
  TUI --> Core
  TUI --> Node

  Node --> Core
```

## Runtime Boundaries

```mermaid
flowchart LR
  Host["Host app<br/>VS Code / Web / Desktop / TUI"]
  Adapter["Runtime adapter<br/>file system, clock, host APIs"]
  Core["Core use cases<br/>project, notes, metadata"]
  UI["UI panels<br/>library, meta"]
  Files[("Local files<br/>Markdown, assets, .lotes")]

  Host --> Adapter
  Host --> Core
  Host --> UI
  Core --> Adapter
  Adapter --> Files
```

Core owns Lotes rules. Apps own runtime behavior. UI owns reusable product panels.

## VS Code Product Shape

```mermaid
flowchart LR
  Library["Library webview<br/>@lotes/ui LibraryView"]
  Editor["VS Code editor<br/>Markdown editing"]
  Meta["Meta webview<br/>@lotes/ui MetaView"]

  Library <--> Extension["Extension host"]
  Meta <--> Extension
  Extension --> Core["@lotes/core"]
  Extension --> Node["@lotes/node"]
  Extension --> Workspace[("Workspace files")]
  Editor --> Workspace
```

VS Code uses its native editor for Markdown body editing. Lotes provides side panels and metadata workflows.

## Future Web / Desktop Shape

```mermaid
flowchart LR
  Shell["App shell"]
  Library["LibraryView<br/>@lotes/ui"]
  Editor["Markdown editor<br/>app owned"]
  Meta["MetaView<br/>@lotes/ui"]
  Core["@lotes/core"]
  FS["File adapter<br/>Browser or Node"]

  Shell --> Library
  Shell --> Editor
  Shell --> Meta
  Shell --> Core
  Core --> FS
```

Web and Desktop can compose a full three-column layout, but the editor remains app-owned.

## Main Flows

### Open Project

```mermaid
sequenceDiagram
  participant App
  participant Core
  participant FS as FileSystemPort
  participant Files

  App->>Core: loadProject({ rootPath, fs })
  Core->>FS: read .lotes
  FS->>Files: read file
  Files-->>FS: config JSON
  FS-->>Core: content
  Core-->>App: project context
```

### List Notes

```mermaid
sequenceDiagram
  participant App
  participant Core
  participant FS as FileSystemPort
  participant UI

  App->>Core: listNotes(project)
  Core->>FS: scan markdown files
  FS-->>Core: file entries and frontmatter
  Core-->>App: NoteSummary[]
  App-->>UI: render notes
```

### Read Note

```mermaid
sequenceDiagram
  participant App
  participant Core
  participant FS as FileSystemPort
  participant Editor

  App->>Core: readNote(project, notePath)
  Core->>FS: read markdown file
  FS-->>Core: full markdown content
  Core-->>App: NoteDocument
  App-->>Editor: open selected note
```

### Create Note

```mermaid
sequenceDiagram
  participant UI
  participant App
  participant Core
  participant FS as FileSystemPort

  UI->>App: create note request
  App->>Core: createNote(project, input)
  Core->>Core: build path and frontmatter
  Core->>FS: write markdown file
  Core-->>App: created note
  App-->>UI: refresh list
```

### Update Metadata

```mermaid
sequenceDiagram
  participant UI
  participant App
  participant Core
  participant FS as FileSystemPort

  UI->>App: update meta patch
  App->>Core: updateNoteMeta(project, path, patch)
  Core->>FS: read markdown
  Core->>Core: update frontmatter and updatedAt
  Core->>FS: write markdown
  Core-->>App: updated summary
  App-->>UI: render new meta
```

## Detailed Package Docs

- [`packages/core`](../packages/core/README.md)
- [`packages/node`](../packages/node/README.md)
- [`packages/ui`](../packages/ui/README.md)
- [`apps/vscode`](../apps/vscode/README.md)
