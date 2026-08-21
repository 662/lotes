# @lotes/core

`@lotes/core` 包含 Lotes 的领域模型和应用用例。

它应该可以被 VS Code、Web、Desktop 和 TUI 共同使用，并且不依赖任何具体宿主运行时。

## 职责

- 定义 Lotes 工程、笔记、元信息、标签、资源和配置类型。
- 定义 core 用例需要的 ports，例如文件系统和时钟。
- 实现工程初始化和加载规则。
- 实现笔记扫描、创建、读取、元信息更新、回收站和基础搜索。
- 在 core 内解析和序列化 Markdown frontmatter。
- 维护系统 frontmatter 规则。

## 非职责

- 不直接依赖 Node `fs` 或 `path`。
- 不依赖 VS Code API。
- 不依赖 DOM、浏览器 API 或 React。
- 不包含 UI 状态和渲染逻辑。
- 不处理宿主特有的文件选择、workspace 或 command 行为。

## 源码结构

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

## 核心类型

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

`title` 来自 Markdown 文件名。Lotes 不使用系统级 `title` frontmatter 字段。

## 加载模型

Lotes 启动时不应该加载所有 Markdown 正文。

Core 使用分阶段加载模型：

1. `loadProject({ rootPath, fs, clock? })` 读取 `.lotes`，校验配置，并返回工程上下文。
2. `listNotes(project)` 在首次使用时构建轻量的内存笔记索引，之后从该索引返回摘要。
3. `readNote(project, notePath)` 在需要时读取并解析完整 Markdown 文档。

对外暴露的笔记列表只包含 `NoteSummary` 数据：路径、标题、文件夹、系统元信息，以及 library 导航和过滤需要的字段。

当文件可能在 core 之外发生变化时，调用方应使用 `refreshNotes(project)` 重建内存索引。

完整 Markdown 正文只在选中某篇笔记时加载。

默认情况下，笔记列表只返回 active 笔记。Trash 是独立产品视图，但仍由同一个索引支持。

## 索引模型

产品先采用可从本地文件重新构建的内存索引，同时保持索引条目形态兼容未来持久化。

```ts
export interface NoteIndexEntry {
  summary: NoteSummary;
  size?: number;
  mtimeMs?: number;
}
```

`size` 和 `mtimeMs` 是文件系统适配器提供的可选提示。Core 后续可以用它们做增量刷新或持久化索引校验。

持久化索引缓存不进入初始产品架构。数据模型保留后续加入的路径：缓存可以在 `.lotes/cache` 下保存按文件路径索引的笔记摘要，并通过文件元信息判断是否失效。

## Ports

Core 通过 ports 访问存储：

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

具体实现放在 core 之外，例如 `@lotes/node`。

## 产品用例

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

`listNotes(project)` 等价于 `listNotes(project, { status: 'active' })`。

`listNotes(project, { status: 'trashed' })` 返回回收站中的笔记。

`deleteNotePermanently(project, notePath)` 会物理删除 Markdown 文件，只应对已经在 Trash 中的笔记使用。

## Frontmatter 规则

系统字段：

- `tags`
- `createdAt`
- `updatedAt`
- `trashedAt`

规则：

- 系统字段不能通过 Lotes API 或 UI 删除，也不能由项目 schema 重新定义。
- `tags` 是唯一允许用户直接修改的系统字段；清空标签时保留空数组，而不是删除该字段。
- `createdAt` 由 Lotes 创建笔记时写入，不能通过通用元数据更新 API 修改。
- `updatedAt` 由 Lotes 自动维护，不能通过通用元数据更新 API 修改。
- `trashedAt` 只能通过移入回收站和恢复操作修改。
- `trashedAt: null` 表示笔记未进入回收站。
- `trashedAt` 为时间戳表示笔记已进入回收站。
- Lotes 写入系统时间时使用本地时间字符串，格式为 `YYYY-MM-DD HH:mm:ss`。
- 已有笔记中的非空时间字符串会尽量保留。
- 进入回收站的笔记默认不出现在普通笔记列表中，只出现在 Trash 列表中。
- Lotes 修改元信息时维护 `updatedAt`。
- 用户仍可直接编辑 Markdown 源文件，Lotes 不会自动修复这类手动修改。
- 文件夹路径表示类目。
- 文件名表示标题。

## 拆分条件

为了保持产品规则一致，Markdown 和 frontmatter 解析由 `@lotes/core` 封装。当前实现使用 `gray-matter` 处理 frontmatter 解析和序列化。

当 Markdown 渲染、导出、Marp 或复杂解析逻辑变多时，再考虑拆出未来的 `@lotes/markdown` package。
