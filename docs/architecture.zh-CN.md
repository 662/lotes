# Lotes 架构

本文档描述 Lotes 的全局架构规划。具体 package 的职责、边界和 API 设计见各自 README。

## Package 关系

```mermaid
flowchart TB
  subgraph Apps
    VSCode["apps/vscode<br/>VS Code 插件"]
    Web["apps/web<br/>未来"]
    Desktop["apps/desktop<br/>未来"]
    TUI["apps/tui<br/>未来"]
  end

  subgraph Packages
    Core["packages/core<br/>领域模型与用例"]
    Node["packages/node<br/>Node 文件系统适配"]
    UI["packages/ui<br/>共享 React 面板"]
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

## 运行时边界

```mermaid
flowchart LR
  Host["宿主应用<br/>VS Code / Web / Desktop / TUI"]
  Adapter["运行时适配<br/>文件系统、时钟、宿主 API"]
  Core["核心用例<br/>工程、笔记、元信息"]
  UI["UI 面板<br/>library、meta"]
  Files[("本地文件<br/>Markdown、assets、.lotes")]

  Host --> Adapter
  Host --> Core
  Host --> UI
  Core --> Adapter
  Adapter --> Files
```

Core 负责 Lotes 规则。Apps 负责运行时行为。UI 负责可复用的产品面板。

## VS Code 产品形态

```mermaid
flowchart LR
  Library["Library webview<br/>@lotes/ui LibraryView"]
  Editor["VS Code 编辑器<br/>Markdown 编辑"]
  Meta["Meta webview<br/>@lotes/ui MetaView"]

  Library <--> Extension["Extension host"]
  Meta <--> Extension
  Extension --> Core["@lotes/core"]
  Extension --> Node["@lotes/node"]
  Extension --> Workspace[("Workspace files")]
  Editor --> Workspace
```

VS Code 版本使用原生编辑器编辑 Markdown 正文。Lotes 提供侧边栏和元信息工作流。

## 未来 Web / Desktop 形态

```mermaid
flowchart LR
  Shell["应用外壳"]
  Library["LibraryView<br/>@lotes/ui"]
  Editor["Markdown 编辑器<br/>由 app 实现"]
  Meta["MetaView<br/>@lotes/ui"]
  Core["@lotes/core"]
  FS["文件适配器<br/>Browser 或 Node"]

  Shell --> Library
  Shell --> Editor
  Shell --> Meta
  Shell --> Core
  Core --> FS
```

Web 和 Desktop 可以组合完整三栏布局，但编辑器仍由具体 app 自己实现。

## 主要流程

### 打开工程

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

### 列出笔记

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

### 读取笔记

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

### 创建笔记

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

### 更新元信息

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

## 详细 Package 文档

- [`packages/core`](../packages/core/README.zh-CN.md)
- [`packages/node`](../packages/node/README.zh-CN.md)
- [`packages/ui`](../packages/ui/README.zh-CN.md)
- [`apps/vscode`](../apps/vscode/README.zh-CN.md)
