# @lotes/node

`@lotes/node` provides Node.js runtime adapters for Lotes.

It is used by apps that can access the local file system through Node, such as VS Code, Tauri main process, CLI, and TUI.

## Responsibilities

- Implement `FileSystemPort` from `@lotes/core` using Node APIs.
- Execute safe file-system operations for host paths provided by core.
- Create directories, write files, and remove files.
- Read directory entries for project and note scanning.
- Copy or write asset files into the configured project assets directory.

## Non-Responsibilities

- No Lotes business rules.
- No Markdown frontmatter parsing.
- No VS Code APIs.
- No React or UI code.
- No browser File System Access API.

## Source Shape

```text
packages/node/src/
├── index.ts
├── file-system.ts
├── atomic-write.ts
├── assets.ts
├── watch.ts
├── project.ts
├── path.ts
├── errors.ts
└── types.ts
```

## Adapter Shape

```ts
import type { FileSystemPort } from '@lotes/core';

export function createNodeFileSystem(options?: NodeFileSystemOptions): FileSystemPort;
```

Default behavior:

- UTF-8 text reads and writes.
- Parent directories are created before writes.
- Writes use same-directory temporary files and atomic rename by default.
- Directory listings are sorted by entry name and expose stable file/directory entries.
- Node filesystem errors are mapped to `NodeLotesError` codes.

## Consumers

```mermaid
flowchart LR
  VSCode["apps/vscode"] --> Node["@lotes/node"]
  Tauri["apps/desktop future"] --> Node
  TUI["apps/tui future"] --> Node
  Node --> CorePorts["@lotes/core ports"]
```

## Path Policy

- Core uses project-relative paths for note and asset identities.
- Apps provide the project root when loading or initializing a project.
- Core joins the project root with validated project-relative paths before calling `FileSystemPort`.
- `@lotes/node` operates on the host paths it receives and does not own Lotes project semantics.
- Host apps remain responsible for selecting or detecting the project root.

## Product Scope

- File read, write, existence checks, and deletion.
- Directory creation.
- Directory listing support for recursive scanning in core.
- Asset directory creation.
- Asset import from host files or bytes.
- Project root detection by walking upward to `.lotes`.
- Best-effort recursive filesystem watching for host paths.
- Portable path helpers for Node consumers.

## Assets

```ts
import { importAsset } from '@lotes/node';

const asset = await importAsset({
  kind: 'file',
  sourcePath: '/Downloads/image.png',
  targetDir: '/Notes/assets',
});
```

Asset import handles file copying, byte writing, safe file names, deduplication, hash naming, and basic media type inference. It does not generate Markdown links or mutate notes.

## Project Detection

```ts
import { detectProjectRoot } from '@lotes/node';

const root = await detectProjectRoot({ startPath: process.cwd() });
```

Project detection walks upward until it finds `.lotes`. It returns a host path or `null`.

## Watching

```ts
import { watchProject } from '@lotes/node';

const watcher = watchProject({ rootPath }, (event) => {
  // event.path is a host path. Apps decide whether to refresh core state.
});

await watcher.close();
```

Watching is a best-effort Node filesystem notification layer. Events are debounced and reported as host path changes. Consumers should treat events as invalidation signals and use core refresh APIs for final state.
