# Lotes VS Code 插件

这是 Lotes 的第一个产品入口。

它使用 VS Code 作为 Markdown 编辑器，并提供 Lotes 自己的侧边栏、命令和元信息工作流。

## 职责

- 在当前 workspace 中识别或初始化 Lotes 工程。
- 注册 Lotes Activity Bar 视图。
- 使用 `@lotes/ui` 渲染 Library Webview。
- 使用 `@lotes/ui` 渲染 Meta Webview。
- 在 VS Code 原生编辑器中打开 Markdown 笔记。
- 将 Webview 事件桥接到 `@lotes/core` 用例。
- 使用 `@lotes/node` 访问本地文件系统。

## 非职责

- 不包含 Lotes 领域规则。
- 不实现 Markdown frontmatter 解析逻辑。
- 不为正文提供自定义 Markdown 编辑器。
- 不在 Webview 挂载代码之外实现可复用产品 UI。

## 运行时形态

```mermaid
flowchart LR
  Library["Library Webview<br/>LibraryView"]
  Meta["Meta Webview<br/>MetaView"]
  Editor["VS Code 原生编辑器"]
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

## 源码结构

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

Webview 源码：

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

`lotes-ui-theme.css` 负责把 VS Code Webview theme variables 映射到 `@lotes/ui` 的 CSS variables。该适配层归 VS Code app 所有，因此 `@lotes/ui` 不直接引用 VS Code 特定变量。

## Webview 协议

VS Code app 负责 Webview 消息通信。`@lotes/ui` 只接收 props 并触发 callbacks。

Webview 需要同时加载共享 UI 样式和 VS Code 本地主题适配层：

```ts
import "@lotes/ui/styles.css";
import "../shared/lotes-ui-theme.css";
```

消息类别：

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

## 已实现行为

- 从当前 workspace 文件夹识别已有 `.lotes` 工程。
- 通过 `Lotes: Initialize Project` 初始化工程。
- 使用 `@lotes/ui` 渲染 Library 和 Meta Activity Bar Webview。
- 在 VS Code 原生编辑器中打开 Markdown 笔记。
- 从 Library 或 `Lotes: Create Note` 命令创建笔记。
- 更新标签、移动笔记到回收站、恢复笔记、永久删除已在回收站中的笔记。
- 通过 VS Code 原生打开能力打开资源文件。
- 通过 `@lotes/core` 刷新状态，并使用 `@lotes/node` 监听本地文件变化作为失效信号。

## 产品视图

Library view：

- All Notes。
- Assets。
- Trash。
- Directories。
- Tags。
- Notes list。

Meta view：

- 当前笔记元信息。
- 标签编辑器。
- 系统 frontmatter 展示。
- 回收站和恢复控制。

Editor：

- VS Code 原生 Markdown 编辑器。
