# Lotes VS Code Extension

This app is the first Lotes product entry point.

It uses VS Code as the Markdown editor and provides Lotes-specific side panels, commands, and metadata workflows.

## Responsibilities

- Detect or initialize a Lotes project in the current workspace.
- Register Lotes Activity Bar views.
- Render the Library Webview using `@lotes/ui`.
- Render the Meta Webview using `@lotes/ui`.
- Open Markdown notes in the native VS Code editor.
- Bridge Webview events to `@lotes/core` use cases.
- Use `@lotes/node` for local file system access.

## Non-Responsibilities

- No Lotes domain rules.
- No Markdown frontmatter parser logic.
- No custom Markdown editor for the note body.
- No reusable product UI implementation outside Webview mounting code.

## Runtime Shape

```mermaid
flowchart LR
  Library["Library Webview<br/>LibraryView"]
  Meta["Meta Webview<br/>MetaView"]
  Editor["VS Code native editor"]
  Host["Extension host"]
  Core["@lotes/core"]
  Node["@lotes/node"]
  Files[("Workspace files")]

  Library <--> Host
  Meta <--> Host
  Host --> Core
  Host --> Node
  Node --> Files
  Editor --> Files
```

## Source Shape

```text
apps/vscode/src/
├── extension.ts
├── providers/
│   ├── library-view-provider.ts
│   └── meta-view-provider.ts
├── services/
│   ├── lotes-workspace.ts
│   └── webview-html.ts
└── protocol.ts
```

Webview source:

```text
apps/vscode/webview/src/
├── library/
│   └── index.tsx
├── meta/
│   └── index.tsx
└── shared/
    ├── vscode-api.ts
    ├── protocol.ts
    └── lotes-ui-theme.css
```

`lotes-ui-theme.css` maps VS Code Webview theme variables to `@lotes/ui` CSS variables. The VS Code app owns this adapter so `@lotes/ui` does not reference VS Code-specific variables directly.

## Webview Contract

The VS Code app owns Webview messaging. `@lotes/ui` only receives props and emits callbacks.

Webviews should load both the shared UI stylesheet and the VS Code-local theme adapter:

```ts
import "@lotes/ui/styles.css";
import "../shared/lotes-ui-theme.css";
```

Message categories:

- `webview:ready`
- `notes:create`
- `notes:open`
- `assets:open`
- `notes:trash`
- `notes:restore`
- `notes:delete-permanently`
- `notes:update-tags`
- `notes:reveal`
- `library:select-filter`
- `refresh`

## Implemented Behavior

- Detects an existing `.lotes` project from the current workspace folder.
- Initializes a project through `Lotes: Initialize Project`.
- Renders Library and Meta Activity Bar Webviews with `@lotes/ui`.
- Opens Markdown notes in the native VS Code editor.
- Creates notes from Library or the `Lotes: Create Note` command.
- Updates tags, moves notes to Trash, restores notes, and permanently deletes trashed notes.
- Opens assets through VS Code's native opener.
- Refreshes from `@lotes/core` and listens for local file changes through `@lotes/node` as invalidation signals.

## Product Views

Library view:

- All Notes.
- Assets.
- Trash.
- Directories.
- Tags.
- Notes list.

Meta view:

- Current note metadata.
- Tags editor.
- System frontmatter display.
- Trash and restore controls.

Editor:

- Native VS Code Markdown editor.
