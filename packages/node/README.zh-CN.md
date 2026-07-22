# @lotes/node

`@lotes/node` 为 Lotes 提供 Node.js 运行时适配。

它用于可以通过 Node 访问本地文件系统的 app，例如 VS Code、Tauri 主进程、CLI 和 TUI。

## 职责

- 使用 Node API 实现 `@lotes/core` 中的 `FileSystemPort`。
- 对 core 提供的宿主路径执行安全的文件系统操作。
- 创建目录、写入文件并删除文件。
- 读取目录项，支持工程和笔记扫描。
- 将资源文件复制或写入工程配置的 assets 目录。

## 非职责

- 不包含 Lotes 业务规则。
- 不解析 Markdown frontmatter。
- 不依赖 VS Code API。
- 不包含 React 或 UI 代码。
- 不实现浏览器 File System Access API。

## 源码结构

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

## Adapter 形态

```ts
import type { FileSystemPort } from '@lotes/core';

export function createNodeFileSystem(options?: NodeFileSystemOptions): FileSystemPort;
```

默认行为：

- 以 UTF-8 读取和写入文本。
- 写入前自动创建父目录。
- 默认使用同目录临时文件和原子 rename 写入。
- 目录列表按名称排序，并返回稳定的文件/目录条目。
- Node 文件系统错误会映射为 `NodeLotesError` 错误码。

## 消费方

```mermaid
flowchart LR
  VSCode["apps/vscode"] --> Node["@lotes/node"]
  Tauri["apps/desktop future"] --> Node
  TUI["apps/tui future"] --> Node
  Node --> CorePorts["@lotes/core ports"]
```

## 路径策略

- Core 使用工程相对路径表示笔记和资源身份。
- App 在加载或初始化工程时提供工程根目录。
- Core 在调用 `FileSystemPort` 前，将工程根目录和已校验的工程相对路径拼接成宿主路径。
- `@lotes/node` 只处理收到的宿主路径，不拥有 Lotes 工程语义。
- 宿主 app 负责选择或识别工程根目录。

## 产品范围

- 文件读取、写入、存在性检查和删除。
- 目录创建。
- 支持 core 递归扫描所需的目录读取。
- 创建资源目录。
- 从宿主文件或字节导入资源。
- 从当前位置向上查找 `.lotes` 来检测工程根目录。
- 面向宿主路径的 best-effort 递归文件监听。
- 供 Node 消费方使用的 portable path helper。

## Assets

```ts
import { importAsset } from '@lotes/node';

const asset = await importAsset({
  kind: 'file',
  sourcePath: '/Downloads/image.png',
  targetDir: '/Notes/assets',
});
```

资源导入负责复制文件、写入字节、安全文件名、去重、hash 命名和基础 media type 推断。它不生成 Markdown 链接，也不修改笔记。

## Project Detection

```ts
import { detectProjectRoot } from '@lotes/node';

const root = await detectProjectRoot({ startPath: process.cwd() });
```

工程检测会向上查找 `.lotes`，返回宿主路径或 `null`。

## Watching

```ts
import { watchProject } from '@lotes/node';

const watcher = watchProject({ rootPath }, (event) => {
  // event.path 是宿主路径。App 自己决定是否刷新 core 状态。
});

await watcher.close();
```

文件监听是 Node 文件系统通知层的 best-effort 封装。事件会 debounce，并以宿主路径变化上报。消费方应把事件视为失效信号，再使用 core refresh API 获取最终状态。
