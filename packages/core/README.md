# @lotes/core

`@lotes/core` contains the Lotes domain model and application use cases.

It should be usable from VS Code, Web, Desktop, and TUI without depending on any specific host runtime.

## Responsibilities

- Define Lotes project, note, metadata, tag, asset, and config types.
- Define ports required by core use cases, such as file system and clock.
- Implement project initialization and loading rules.
- Implement note scanning, creation, reading, metadata updates, Trash, and basic search.
- Parse and serialize Markdown frontmatter for Lotes notes.
- Enforce system frontmatter rules.

## Non-Responsibilities

- No direct dependency on Node `fs` or `path`.
- No dependency on VS Code APIs.
- No dependency on DOM, browser APIs, or React.
- No UI state or rendering logic.
- No host-specific file picker, workspace, or command behavior.

## Source Shape

```text
packages/core/src/
├── index.ts
├── project/
│   ├── types.ts
│   └── service.ts
├── note/
│   ├── types.ts
│   ├── markdown.ts
│   └── service.ts
├── asset/
│   ├── types.ts
│   └── service.ts
├── ports/
│   ├── file-system.ts
│   └── clock.ts
├── path.ts
└── errors.ts
```

## Core Types

```ts
export interface LotesConfig {
  assetsDir: string;
  schema?: unknown;
}

export interface NoteMeta {
  tags: string[];
  createdAt: string;
  updatedAt: string;
  trashedAt: string | null;
}

export interface NoteSummary {
  path: string;
  title: string;
  excerpt: string;
  folder: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  trashedAt: string | null;
}

export interface NoteDocument {
  summary: NoteSummary;
  body: string;
  frontmatter: NoteMeta & Record<string, unknown>;
}

export type NoteListStatus = 'active' | 'trashed' | 'all';
```

`title` is derived from the Markdown file name. Lotes does not use a system `title` frontmatter field.

## Loading Model

Lotes should not load every Markdown body when an app starts.

Core uses a staged loading model:

1. `loadProject({ rootPath, fs, clock? })` reads `.lotes`, validates config, and returns a project context.
2. `listNotes(project)` builds a lightweight in-memory note index on first use, then returns summaries from that index.
3. `readNote(project, notePath)` reads and parses the full Markdown document on demand.

The public note list exposes `NoteSummary` data only: path, title, folder, system metadata, and other fields needed by library navigation and filtering.

When files may have changed outside core, callers should use `refreshNotes(project)` to rebuild the in-memory index.

The full Markdown body is loaded only for the selected note.

By default, note listing returns active notes only. Trash is a separate product view backed by the same index.

## Index Model

The product starts with an in-memory index that can be rebuilt from local files, while keeping the index entry shape compatible with future persistence.

```ts
export interface NoteIndexEntry {
  summary: NoteSummary;
  size?: number;
  mtimeMs?: number;
}
```

`size` and `mtimeMs` are optional hints supplied by the file-system adapter. Core can use them for future incremental refresh or persistent index validation.

Persistent index caching is not part of the initial product architecture. The data model keeps a path for adding it later: a cache can store note summaries under `.lotes/cache`, keyed by file path and invalidated by file metadata.

## Ports

Core talks to storage through ports:

```ts
export interface FileSystemPort {
  readFile(path: string): Promise<string>;
  writeFile(path: string, content: string): Promise<void>;
  exists(path: string): Promise<boolean>;
  readDir(path: string): Promise<FileEntry[]>;
  mkdir(path: string): Promise<void>;
  removeFile(path: string): Promise<void>;
}
```

Concrete implementations live outside core, for example in `@lotes/node`.

## Product Use Cases

- `initProject({ rootPath, fs, clock?, config?, overwrite? })`
- `loadProject({ rootPath, fs, clock? })`
- `listNotes(project, options?)`
- `createNote(project, input)`
- `readNote(project, notePath)`
- `updateNoteMeta(project, notePath, patch)`
- `trashNote(project, notePath)`
- `restoreNote(project, notePath)`
- `deleteNotePermanently(project, notePath)`
- `searchNotes(project, { query, status? })`
- `refreshNotes(project)`
- `listAssets(project)`

`listNotes(project)` is equivalent to `listNotes(project, { status: 'active' })`.

`listNotes(project, { status: 'trashed' })` returns notes in Trash.

`deleteNotePermanently(project, notePath)` physically deletes the Markdown file and should only be used for notes already in Trash.

## Frontmatter Rules

System fields:

- `tags`
- `createdAt`
- `updatedAt`
- `trashedAt`

Rules:

- System fields cannot be removed through Lotes APIs or UI and cannot be redefined by the project schema.
- `tags` is the only system field that users can edit directly; clearing it stores an empty array rather than removing the field.
- `createdAt` is assigned when Lotes creates a note and cannot be changed through general metadata update APIs.
- `updatedAt` is maintained by Lotes and cannot be changed through general metadata update APIs.
- `trashedAt` can only be changed through the dedicated Trash and Restore operations.
- `trashedAt: null` means the note is not in Trash.
- A timestamp in `trashedAt` means the note is in Trash.
- Lotes writes system timestamps as local timestamp strings in `YYYY-MM-DD HH:mm:ss` format.
- Existing non-empty timestamp strings are preserved when possible.
- Trashed notes are excluded from default note lists and appear in Trash-specific lists.
- `updatedAt` is maintained when Lotes changes metadata.
- Direct edits to Markdown source remain under the user's control and are not automatically repaired.
- Folder path represents category.
- File name represents title.

## Split Criteria

Markdown and frontmatter parsing is wrapped inside `@lotes/core` for product coherence. The current implementation delegates frontmatter parsing and serialization to `gray-matter`.

It can be split into a future `@lotes/markdown` package when Markdown rendering, export, Marp, or complex parsing becomes large enough to justify a separate package.
