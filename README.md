# Lotes

[![CI](https://github.com/662/lotes/actions/workflows/ci.yml/badge.svg)](https://github.com/662/lotes/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

> 本地优先、纯文件、低心智负担的 Markdown 笔记工具。

Lotes 是一个本地优先的轻量笔记管理工具，面向泛办公用户的日常笔记、会议记录、总结和报告。

它不强调知识管理、双链、图谱或复杂的个人知识库方法论。Lotes 关注的是更朴素的工作需求：用一组普通的 Markdown 文件，长期、稳定、可控地管理自己的文字记录，并在需要时整理成可以分发或演示的材料。

> [!IMPORTANT]
> Lotes 仍处于早期开发阶段，数据格式和 API 可能继续调整。请在使用真实资料时保留独立备份。

## 快速开始

当前可用入口是 VS Code 扩展，尚未发布到扩展市场。参与开发或本地试用需要 Node.js 20+、pnpm 10.33.4 和 VS Code 1.120+。

```bash
git clone git@github.com:662/lotes.git
cd lotes
corepack enable
pnpm install --frozen-lockfile
pnpm build
```

然后使用 VS Code 打开仓库，通过 Extension Development Host 启动扩展。开发时可运行 `pnpm dev`，提交前请运行：

```bash
pnpm lint
pnpm typecheck
pnpm --filter @lotes/core test
pnpm --filter @lotes/node test
pnpm build
```

## 仓库结构

- `apps/vscode`：VS Code 扩展及其 Webview。
- `packages/core`：与运行环境无关的 Lotes 领域逻辑。
- `packages/node`：Node.js 文件系统适配层。
- `packages/ui`：共享 React UI 组件。
- `docs`：架构与设计文档。

更详细的设计说明见[架构文档](docs/architecture.zh-CN.md)。

## 项目定位

Lotes 面向有日常文字记录需求的普通办公用户。

它适合用来管理：

- 日常笔记
- 会议记录
- 工作总结
- 调研记录
- 周报、月报和阶段报告
- 可继续整理为 PDF 或演示稿的文档素材

Lotes 的核心不是建立一套复杂的知识系统，而是提供一个轻量、可迁移、低心智负担的本地笔记工程。

## 为什么是 Lotes

很多笔记工具会把内容放进数据库、云服务或私有格式中。它们提供了强大的能力，但也带来了额外的复杂度：账号、同步、迁移、锁定、协作模型、知识网络和工具依赖。

Lotes 选择另一条路线：

- 内容就是本地文件。
- Markdown 是主要书写格式。
- 文件夹就是类目和组织方式。
- 文件名就是笔记标题。
- frontmatter 只保存必要的机器可读元信息。
- 任意编辑器都可以打开和修改笔记。
- 同步和版本管理由用户自行处理，Lotes 不做要求。

即使离开 Lotes，笔记仍然是清晰、可读、可迁移的普通文件。

## 核心特性

### 本地优先

Lotes 管理的是用户自己的目录。笔记、配置和资源文件都保存在用户可直接访问的文件系统中，不依赖云服务保存内容。

### 纯文件

Lotes 不把笔记锁进私有数据库。一个 Lotes 工程本质上是一个普通目录，其中包含 Markdown 文件、资源文件和一个用于描述工程配置的 `.lotes` 文件。

### Markdown + Frontmatter

笔记正文使用 Markdown 编写。笔记元信息使用 frontmatter 表达，用于记录标签、本地创建时间、本地更新时间和回收站时间等信息。

### 文件名即标题

Lotes 使用 Markdown 文件名作为笔记标题，不提供 `title` 作为系统 frontmatter 字段。

如果文档需要一个更正式、更长的展示标题，可以写在正文的一级标题中。

```md
---
tags: [report]
createdAt: '2026-06-17 10:00:00'
updatedAt: '2026-06-17 10:00:00'
trashedAt: null
---

# 2026 年第二季度产品与研发协作复盘

正文内容……
```

### 文件夹即类目

Lotes 建议使用文件夹管理笔记类目，不提供 `category` 等预设分类字段。

这种方式更贴近文件系统本身，也更容易被文件管理器、VS Code 和其他编辑器理解。

### 工程级资源管理

Lotes 工程可以配置一个资源文件目录，默认目录为 `assets`。

当用户在笔记中粘贴图片或附件时，Lotes 会将资源文件放入工程级资源目录，并在 Markdown 中插入对应引用。

### 多入口使用

Lotes 计划支持四种使用方式，让同一套本地笔记可以在不同场景下被访问和编辑：

- VS Code 插件
- Web
- Tauri 桌面版
- TUI

项目会优先从 VS Code 插件开始。Web、桌面版和 TUI 将作为后续路线图逐步推进。

## Lotes 工程

一个 Lotes 工程是一个包含 `.lotes` 文件的本地目录。

`.lotes` 使用 JSON 格式，用于描述工程级配置，例如资源目录和用户私有字段等。

示例：

```json
{
  "assetsDir": "assets",
  "schema": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "type": "object",
    "properties": {
      "project": {
        "type": "string"
      },
      "source": {
        "type": "string"
      }
    }
  }
}
```

系统预设字段由 Lotes 内置，不出现在 `.lotes` 配置中，也不允许删除。用户可以通过 `.lotes` 中的 JSON Schema 定义自己的私有字段。

## 笔记格式

Lotes 笔记是带有 frontmatter 的 Markdown 文件。

系统 frontmatter 字段包括：

- `tags`：标签列表
- `createdAt`：笔记创建时间，Lotes 写入时使用本地时间字符串 `YYYY-MM-DD HH:mm:ss`
- `updatedAt`：笔记最后更新时间，Lotes 写入时使用本地时间字符串 `YYYY-MM-DD HH:mm:ss`
- `trashedAt`：进入回收站的时间，`null` 表示未进入回收站

系统字段不能通过 Lotes UI 或 API 删除，也不能由项目 JSON Schema 重新定义。`tags` 可由用户编辑，但清空时会保留空数组；`createdAt` 和 `updatedAt` 为只读字段；`trashedAt` 只能通过移入回收站和恢复操作修改。用户仍可直接编辑 Markdown 源文件，Lotes 不会自动修复这类手动修改。

Lotes 不提供 `category` 等预设类目字段。类目由文件夹表达，标签由 `tags` 表达。

示例：

```md
---
tags: [meeting, product]
createdAt: '2026-06-17 10:00:00'
updatedAt: '2026-06-17 11:20:00'
trashedAt: null
---

# 会议背景

这里是会议记录正文。
```

回收站规则：

- `trashedAt: null` 表示笔记未进入回收站。
- `trashedAt` 为时间值时，表示笔记已进入回收站。
- 进入回收站的笔记默认不出现在 All Notes 中，只出现在 Trash 中。
- 从 Trash 中可以恢复笔记，也可以彻底删除文件。

Lotes 不使用 `status` 字段，也不使用单独的 `trashed` 布尔字段。回收站状态由 `trashedAt` 统一表达，避免字段之间出现不一致。

除了系统字段，用户还可以在 `.lotes` 中通过 JSON Schema 定义私有字段。私有字段属于当前工程，不影响 Lotes 的基础能力。

Lotes 会尽量保留已有笔记中的非空时间字符串，不强制把历史笔记转换为 UTC 或其他格式。

## Web 使用方式

Lotes Web 版本计划采用 Web Server 形态。

理想使用方式是通过 Docker 部署 Lotes Web Server，并将本地或服务器上的 notes 目录挂载到容器中。Web Server 直接读写挂载目录中的 Lotes 工程，用户通过浏览器访问 Web 界面完成在线编辑和管理。

这种方式仍然保持纯文件模型：笔记内容不进入私有数据库，`.lotes`、Markdown 文件和资源文件仍然保存在用户挂载的目录中。

当前阶段默认用户在本地或受信任的安全环境中部署 Lotes Web Server，不把公开互联网暴露、权限隔离、多用户认证等安全问题作为优先目标。

Web 端计划支持：

- 初始化 Lotes 工程
- 浏览和编辑 Markdown 笔记
- 管理 frontmatter
- 搜索笔记
- 管理标签
- 管理回收站内容
- 处理资源文件
- 导出文档

## 导出与分发

Lotes 面向真实的办公产出场景。笔记不仅用于记录，也可能被整理成可以分发或演示的材料。

后续计划支持：

- 导出 PDF
- 基于 Marp 导出演示文稿

这些能力属于产品增强路线，优先级低于核心笔记管理、元信息管理和本地文件工作流。

## 外部文件管理

Lotes 不内置账号系统，也不提供同步或版本管理能力。

用户可以按照自己的习惯处理 Lotes 工程目录的备份、同步和版本管理。Lotes 不要求、不推荐、也不绑定任何具体工具。

Lotes 的职责是保持文件结构清晰、内容可读、可迁移，而不是接管用户的外部文件管理方案。

## 非目标

Lotes 会刻意避免成为一个复杂系统。

当前阶段，Lotes 不计划：

- 提供在线账号系统
- 提供自有云同步
- 做团队实时协作
- 强调双链笔记
- 强调知识图谱
- 建立复杂的知识管理方法论
- 使用私有数据库锁定用户内容
- 替代专业知识库、项目管理系统或协作文档平台

Lotes 的目标是把普通文件组织好，把常见办公记录写好、找得到、带得走。

## 路线图

### 第一阶段：VS Code 插件

- 识别和初始化 Lotes 工程
- 管理 `.lotes` 配置
- 创建 Markdown 笔记
- 自动维护系统 frontmatter 字段
- 支持标签和回收站
- 支持工程级资源目录
- 粘贴图片或附件时自动保存资源文件
- 提供基础搜索和列表视图

### 第二阶段：Web 版本

- 提供 Lotes Web Server
- 支持通过 Docker 挂载 notes 目录部署
- 提供笔记浏览、编辑、搜索和管理能力
- 支持工程初始化和资源管理

### 第三阶段：导出能力

- 导出 PDF
- 基于 Marp 导出演示文稿

### 第四阶段：桌面版和 TUI

- 基于 Tauri 提供桌面版
- 提供适合终端工作流的 TUI

## 当前状态

Lotes 目前处于产品设计与实现阶段。项目会从 VS Code 插件开始，围绕工程模型、笔记格式和真实办公工作流持续演进。

## 开源协议

欢迎通过 [Issue](https://github.com/662/lotes/issues) 和 Pull Request 参与项目。提交代码前请阅读[贡献指南](CONTRIBUTING.md)与[行为准则](CODE_OF_CONDUCT.md)；安全问题请遵循[安全策略](SECURITY.md)私下报告。

Lotes 使用 [MIT License](LICENSE) 开源。
