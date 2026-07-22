import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import {
  atomicWriteFile,
  createNodeFileSystem,
  detectProjectRoot,
  fromPortablePath,
  importAsset,
  isSamePath,
  NodeLotesError,
  normalizeHostPath,
  toPortablePath,
  watchProject,
} from "../dist/index.js";

test("implements FileSystemPort with stable directory entries", async () => {
  await withTempDir(async (root) => {
    const nodeFs = createNodeFileSystem();
    const notePath = path.join(root, "notes", "a.md");

    await nodeFs.writeFile(notePath, "hello");

    assert.equal(await nodeFs.readFile(notePath), "hello");
    assert.equal(await nodeFs.exists(notePath), true);
    assert.equal(await nodeFs.exists(path.join(root, "missing.md")), false);

    const entries = await nodeFs.readDir(path.join(root, "notes"));
    assert.deepEqual(entries.map((entry) => ({ name: entry.name, type: entry.type, size: entry.size })), [
      { name: "a.md", type: "file", size: 5 },
    ]);

    await nodeFs.mkdir(path.join(root, "empty", "nested"));
    assert.equal(await nodeFs.exists(path.join(root, "empty", "nested")), true);

    await nodeFs.removeFile(notePath);
    assert.equal(await nodeFs.exists(notePath), false);
  });
});

test("maps Node filesystem errors to NodeLotesError", async () => {
  await withTempDir(async (root) => {
    const nodeFs = createNodeFileSystem();

    await assert.rejects(() => nodeFs.readFile(path.join(root, "missing.md")), (error) => {
      assert.equal(error instanceof NodeLotesError, true);
      assert.equal(error.code, "NODE_FILE_NOT_FOUND");
      return true;
    });
  });
});

test("writes files atomically and cleans temporary files", async () => {
  await withTempDir(async (root) => {
    const filePath = path.join(root, "nested", "note.md");

    await atomicWriteFile(filePath, "first");
    await atomicWriteFile(filePath, "second");

    assert.equal(await fs.readFile(filePath, "utf8"), "second");
    assert.deepEqual((await fs.readdir(path.dirname(filePath))).filter((name) => name.includes(".lotes-tmp-")), []);
  });
});

test("imports assets from files and bytes with deterministic naming", async () => {
  await withTempDir(async (root) => {
    const sourcePath = path.join(root, "source image.png");
    const targetDir = path.join(root, "assets");
    await fs.writeFile(sourcePath, "image-a");

    const first = await importAsset({ kind: "file", sourcePath, targetDir });
    const second = await importAsset({ kind: "bytes", bytes: new TextEncoder().encode("image-b"), targetDir, preferredName: "source image.png" });
    const hashed = await importAsset(
      { kind: "bytes", bytes: new TextEncoder().encode("same"), targetDir, preferredName: "unsafe/name?.txt" },
      { naming: "hash" },
    );

    assert.equal(first.filename, "source image.png");
    assert.equal(first.mediaType, "image/png");
    assert.equal(await fs.readFile(first.path, "utf8"), "image-a");
    assert.equal(second.filename, "source image-1.png");
    assert.equal(await fs.readFile(second.path, "utf8"), "image-b");
    assert.match(hashed.filename, /^[a-f0-9]{16}\.txt$/);
    assert.equal(hashed.mediaType, "text/plain");
  });
});

test("does not overwrite existing assets when preserving names", async () => {
  await withTempDir(async (root) => {
    const targetDir = path.join(root, "assets");
    await fs.mkdir(targetDir);
    await fs.writeFile(path.join(targetDir, "image.png"), "original");

    await assert.rejects(
      () => importAsset({ kind: "bytes", bytes: new TextEncoder().encode("new"), targetDir, preferredName: "image.png" }, { naming: "preserve" }),
      (error) => {
        assert.equal(error instanceof NodeLotesError, true);
        assert.equal(error.code, "NODE_ALREADY_EXISTS");
        return true;
      },
    );

    assert.equal(await fs.readFile(path.join(targetDir, "image.png"), "utf8"), "original");
  });
});

test("detects project root by walking upward from files and directories", async () => {
  await withTempDir(async (root) => {
    const projectRoot = path.join(root, "project");
    const notePath = path.join(projectRoot, "folder", "note.md");
    await fs.mkdir(path.dirname(notePath), { recursive: true });
    await fs.writeFile(path.join(projectRoot, ".lotes"), "{}");
    await fs.writeFile(notePath, "note");

    assert.equal(await detectProjectRoot({ startPath: notePath }), projectRoot);
    assert.equal(await detectProjectRoot({ startPath: path.dirname(notePath) }), projectRoot);
    assert.equal(await detectProjectRoot({ startPath: root }), null);
  });
});

test("provides host and portable path helpers", () => {
  assert.equal(toPortablePath(path.join("a", "b", "c.md")), "a/b/c.md");
  assert.equal(fromPortablePath("a/b/c.md"), path.join("a", "b", "c.md"));
  assert.equal(normalizeHostPath(path.join("a", ".", "b")), path.join("a", "b"));
  assert.equal(isSamePath(path.join("a", "b"), path.join("a", "b")), true);
});

test("watches project filesystem changes as best-effort host path events", async () => {
  await withTempDir(async (root) => {
    await fs.mkdir(path.join(root, "folder"));
    const events = [];
    const watcher = watchProject({ rootPath: root, debounceMs: 10 }, (event) => events.push(event));
    const filePath = path.join(root, "note.md");
    const nestedPath = path.join(root, "folder", "nested.md");

    try {
      await fs.writeFile(filePath, "hello");
      await fs.writeFile(nestedPath, "nested");
      await waitFor(() => events.some((event) => event.path === filePath));
      await waitFor(() => events.some((event) => event.path === nestedPath));
    } finally {
      await watcher.close();
    }

    assert.equal(events.some((event) => event.path === filePath && event.kind === "file"), true);
    assert.equal(events.some((event) => event.path === nestedPath && event.kind === "file"), true);
  });
});

test("watches subdirectories created after the watcher starts", async () => {
  await withTempDir(async (root) => {
    const events = [];
    const watcher = watchProject({ rootPath: root, debounceMs: 10 }, (event) => events.push(event));
    const folderPath = path.join(root, "later");
    const nestedFolderPath = path.join(folderPath, "nested");
    const filePath = path.join(nestedFolderPath, "note.md");

    try {
      await fs.mkdir(nestedFolderPath, { recursive: true });
      await waitFor(() => events.some((event) => event.path === folderPath));
      await fs.writeFile(filePath, "hello");
      await waitFor(() => events.some((event) => event.path === filePath));
    } finally {
      await watcher.close();
    }

    assert.equal(events.some((event) => event.path === filePath && event.kind === "file"), true);
  });
});

async function withTempDir(run) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "lotes-node-"));
  try {
    await run(root);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
}

async function waitFor(predicate) {
  const start = Date.now();
  while (Date.now() - start < 2_000) {
    if (predicate()) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  assert.fail("Timed out waiting for watcher event");
}
