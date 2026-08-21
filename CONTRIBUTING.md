# Contributing to Lotes

Thank you for your interest in Lotes. Bug reports, design discussions, documentation fixes, and code contributions are welcome.

## Before you start

- Search existing issues and discussions first.
- Use an issue template for bugs and feature requests.
- For a substantial behavior or architecture change, open an issue before investing in an implementation.
- Never include personal notes, credentials, or other sensitive data in examples, logs, or fixtures.

## Local development

Requirements: Node.js 20 or newer (Node.js 22 is used in CI) and pnpm 10.33.4.

```bash
git clone git@github.com:662/lotes.git
cd lotes
corepack enable
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm --filter @lotes/core test
pnpm --filter @lotes/node test
pnpm build
```

Use `pnpm dev` to start package development tasks. To work on the VS Code extension, open the repository in VS Code and use the extension development host after building or starting its watch task.

## Pull requests

Keep pull requests focused and explain both the user-visible outcome and the validation performed. Add or update tests for behavioral changes. Use clear, imperative commit messages following Conventional Commits, such as `feat(core): support custom metadata` or `fix(vscode): preserve asset links`.

By contributing, you agree that your contribution is licensed under the repository's MIT License.
