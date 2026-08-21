import assert from "node:assert/strict"
import test from "node:test"
import {
  createNote,
  deleteNotePermanently,
  initProject,
  listAssets,
  listNotes,
  loadProject,
  readNote,
  refreshNotes,
  removeNoteCustomField,
  restoreNote,
  searchNotes,
  trashNote,
  updateNoteFrontmatter,
  updateNoteMeta,
  LotesError,
  NOTE_SYSTEM_META_FIELDS,
  compareTimestamps,
  parseTimestamp,
} from "../dist/index.js"

const fixedClock = {
  now: () => new Date(2026, 5, 22, 10, 0, 0),
}

test("initializes and loads a project", async () => {
  const fs = new MemoryFileSystem()

  const project = await initProject({ rootPath: "/notes", fs, clock: fixedClock })
  const loaded = await loadProject({ rootPath: "/notes", fs, clock: fixedClock })

  assert.equal(project.config.assetsDir, "assets")
  assert.equal(loaded.config.assetsDir, "assets")
  assert.equal(await fs.exists("/notes/.lotes"), true)
  assert.equal(await fs.exists("/notes/assets"), true)
})

test("lists notes from a lightweight index without loading assets or hidden directories", async () => {
  const fs = new MemoryFileSystem({
    "/notes/.lotes": JSON.stringify({ assetsDir: "assets" }),
    "/notes/daily/today.md": "---\ntags: [work, meeting]\ncreatedAt: 2026-06-21 09:00:00\nupdatedAt: 2026-06-21 10:00:00\ntrashedAt: null\n---\n\n# Today",
    "/notes/assets/ignored.md": "---\ntags: [asset]\n---\n\nnot a note",
    "/notes/.hidden/ignored.md": "# hidden",
  })
  const project = await loadProject({ rootPath: "/notes", fs, clock: fixedClock })

  const notes = await listNotes(project)

  assert.deepEqual(notes, [
    {
      path: "daily/today.md",
      title: "today",
      excerpt: "",
      folder: "daily",
      tags: ["work", "meeting"],
      createdAt: "2026-06-21 09:00:00",
      updatedAt: "2026-06-21 10:00:00",
      trashedAt: null,
    },
  ])
})

test("derives a plain-text excerpt from the first non-heading paragraph", async () => {
  const longParagraph = "😀".repeat(201)
  const fs = new MemoryFileSystem({
    "/notes/.lotes": JSON.stringify({ assetsDir: "assets" }),
    "/notes/formatted.md": [
      "# Document title",
      "",
      "## Introduction",
      "",
      "> A **bold** [link](https://example.com) and `code`",
      "> continue with ![image](image.png).",
      "",
      "This later paragraph is not included.",
    ].join("\n"),
    "/notes/long.md": longParagraph,
    "/notes/no-prose.md": "# Heading only\n\n```ts\nconst value = 1\n```",
    "/notes/setext.md": "Document title\n==============\n\nActual summary.",
  })
  const project = await loadProject({ rootPath: "/notes", fs, clock: fixedClock })

  assert.equal((await readNote(project, "formatted.md")).summary.excerpt, "A bold link and code continue with image.")
  assert.equal((await readNote(project, "long.md")).summary.excerpt, "😀".repeat(200))
  assert.equal((await readNote(project, "no-prose.md")).summary.excerpt, "")
  assert.equal((await readNote(project, "setext.md")).summary.excerpt, "Actual summary.")
})

test("reads notes without frontmatter and completes system fields only when writing", async () => {
  const fs = new MemoryFileSystem({
    "/notes/.lotes": JSON.stringify({ assetsDir: "assets" }),
    "/notes/plain.md": "plain body",
  })
  const project = await loadProject({ rootPath: "/notes", fs, clock: fixedClock })

  const before = await readNote(project, "plain.md")
  assert.equal(before.body, "plain body")
  assert.equal(before.summary.createdAt, "")
  assert.equal(await fs.readFile("/notes/plain.md"), "plain body")

  const after = await updateNoteMeta(project, "plain.md", { tags: ["draft"] })
  assert.equal(after.summary.createdAt, "2026-06-22 10:00:00")
  assert.equal(after.summary.updatedAt, "2026-06-22 10:00:00")
  assert.deepEqual((await readNote(project, "plain.md")).summary.tags, ["draft"])
  assert.match(await fs.readFile("/notes/plain.md"), /createdAt: '2026-06-22 10:00:00'/)
})

test("parses YAML frontmatter with nested custom fields and timestamp values", async () => {
  const fs = new MemoryFileSystem({
    "/notes/.lotes": JSON.stringify({ assetsDir: "assets" }),
    "/notes/research.md": `---
tags:
  - product
  - research
createdAt: 2026-06-17 10:00:00
updatedAt: 2026-06-17 11:20:00
trashedAt: null
source:
  url: "https://example.com/a:b"
  score: 3
summary: |
  first line
  second line
---

# Research`,
  })
  const project = await loadProject({ rootPath: "/notes", fs, clock: fixedClock })

  const note = await readNote(project, "research.md")

  assert.deepEqual(note.summary.tags, ["product", "research"])
  assert.equal(note.summary.createdAt, "2026-06-17 10:00:00")
  assert.deepEqual(note.frontmatter.source, { url: "https://example.com/a:b", score: 3 })
  assert.equal(note.frontmatter.summary, "first line\nsecond line\n")
})

test("creates, updates, trashes, restores, and permanently deletes notes", async () => {
  const fs = new MemoryFileSystem({
    "/notes/.lotes": JSON.stringify({ assetsDir: "assets" }),
  })
  const project = await loadProject({ rootPath: "/notes", fs, clock: fixedClock })

  const created = await createNote(project, {
    path: "projects/plan.md",
    body: "# Plan",
    meta: { tags: ["product"], project: "Lotes" },
  })
  assert.equal(created.summary.path, "projects/plan.md")
  assert.deepEqual(created.summary.tags, ["product"])
  assert.equal(created.frontmatter.project, "Lotes")

  await updateNoteMeta(project, "projects/plan.md", { tags: ["product", "review"] })
  const updated = await readNote(project, "projects/plan.md")
  assert.deepEqual(updated.summary.tags, ["product", "review"])
  assert.equal(updated.summary.updatedAt, "2026-06-22 10:00:00")

  await trashNote(project, "projects/plan.md")
  assert.deepEqual(await listNotes(project), [])
  assert.equal((await listNotes(project, { status: "trashed" })).length, 1)

  await restoreNote(project, "projects/plan.md")
  assert.equal((await listNotes(project)).length, 1)

  await trashNote(project, "projects/plan.md")
  await deleteNotePermanently(project, "projects/plan.md")
  assert.equal(await fs.exists("/notes/projects/plan.md"), false)
})

test("removes custom fields without allowing system field removal", async () => {
  const fs = new MemoryFileSystem({
    "/notes/.lotes": JSON.stringify({ assetsDir: "assets" }),
    "/notes/note.md": "---\ntags: [work]\ncreatedAt: 2026-06-20 00:00:00\nupdatedAt: 2026-06-20 00:00:00\ntrashedAt: null\nrating: 5\n---\n\nbody",
  })
  const project = await loadProject({ rootPath: "/notes", fs, clock: fixedClock })

  const updated = await removeNoteCustomField(project, "note.md", "rating")
  assert.equal(Object.hasOwn(updated.frontmatter, "rating"), false)
  assert.equal(updated.summary.updatedAt, "2026-06-22 10:00:00")
  for (const key of NOTE_SYSTEM_META_FIELDS) {
    await assert.rejects(removeNoteCustomField(project, "note.md", key), (error) => {
      assert.equal(error instanceof LotesError, true)
      assert.equal(error.code, "NOTE_META_READONLY")
      return true
    })
  }
})

test("keeps system timestamps and trash state under dedicated core operations", async () => {
  const fs = new MemoryFileSystem({
    "/notes/.lotes": JSON.stringify({ assetsDir: "assets" }),
    "/notes/note.md": "---\ntags: []\ncreatedAt: 2026-06-20 00:00:00\nupdatedAt: 2026-06-20 01:00:00\ntrashedAt: null\n---\n\nbody",
  })
  const project = await loadProject({ rootPath: "/notes", fs, clock: fixedClock })

  for (const update of [updateNoteMeta, updateNoteFrontmatter]) {
    for (const key of ["createdAt", "updatedAt", "trashedAt"]) {
      await assert.rejects(update(project, "note.md", { [key]: "2026-01-01 00:00:00" }), (error) => {
        assert.equal(error instanceof LotesError, true)
        assert.equal(error.code, "NOTE_META_READONLY")
        return true
      })
    }
  }

  const updated = await updateNoteMeta(project, "note.md", { tags: ["allowed"] })
  assert.equal(updated.summary.createdAt, "2026-06-20 00:00:00")
  assert.equal(updated.summary.updatedAt, "2026-06-22 10:00:00")
  assert.equal(updated.summary.trashedAt, null)
})

test("assigns system timestamps and trash state when creating notes", async () => {
  const fs = new MemoryFileSystem({
    "/notes/.lotes": JSON.stringify({ assetsDir: "assets" }),
  })
  const project = await loadProject({ rootPath: "/notes", fs, clock: fixedClock })

  for (const key of ["createdAt", "updatedAt", "trashedAt"]) {
    await assert.rejects(createNote(project, { path: `invalid-${key}.md`, meta: { [key]: "2020-01-01 00:00:00" } }), (error) => {
      assert.equal(error instanceof LotesError, true)
      assert.equal(error.code, "NOTE_META_READONLY")
      return true
    })
  }

  const created = await createNote(project, { path: "created.md", meta: { tags: ["allowed"] } })
  assert.equal(created.summary.createdAt, "2026-06-22 10:00:00")
  assert.equal(created.summary.updatedAt, "2026-06-22 10:00:00")
  assert.equal(created.summary.trashedAt, null)
})

test("uses one timestamp when moving a note to Trash", async () => {
  const fs = new MemoryFileSystem({
    "/notes/.lotes": JSON.stringify({ assetsDir: "assets" }),
    "/notes/note.md": "---\ntags: []\ncreatedAt: 2026-06-20 00:00:00\nupdatedAt: 2026-06-20 00:00:00\ntrashedAt: null\n---\n\nbody",
  })
  const clock = sequentialClock([
    [2026, 5, 22, 10, 0, 0],
    [2026, 5, 22, 10, 0, 1],
  ])
  const project = await loadProject({ rootPath: "/notes", fs, clock })

  const trashed = await trashNote(project, "note.md")

  assert.equal(trashed.summary.trashedAt, "2026-06-22 10:00:00")
  assert.equal(trashed.summary.updatedAt, "2026-06-22 10:00:00")
})

test("rejects permanent deletion of active notes", async () => {
  const fs = new MemoryFileSystem({
    "/notes/.lotes": JSON.stringify({ assetsDir: "assets" }),
    "/notes/active.md": "---\ntags: []\ncreatedAt: 2026-06-20 00:00:00\nupdatedAt: 2026-06-20 00:00:00\ntrashedAt: null\n---\n\nactive",
  })
  const project = await loadProject({ rootPath: "/notes", fs, clock: fixedClock })

  await assert.rejects(deleteNotePermanently(project, "active.md"), (error) => {
    assert.equal(error instanceof LotesError, true)
    assert.equal(error.code, "NOTE_NOT_TRASHED")
    return true
  })
})

test("refreshes note index and searches summaries", async () => {
  const fs = new MemoryFileSystem({
    "/notes/.lotes": JSON.stringify({ assetsDir: "assets" }),
    "/notes/a.md": "---\ntags: [alpha]\ncreatedAt: 2026-06-20 00:00:00\nupdatedAt: 2026-06-20 00:00:00\ntrashedAt: null\n---\n\nA",
  })
  const project = await loadProject({ rootPath: "/notes", fs, clock: fixedClock })

  assert.equal((await listNotes(project)).length, 1)
  await fs.writeFile("/notes/b.md", "---\ntags: [beta]\ncreatedAt: 2026-06-21 00:00:00\nupdatedAt: 2026-06-21 00:00:00\ntrashedAt: null\n---\n\nB")
  assert.equal((await listNotes(project)).length, 1)

  await refreshNotes(project)
  assert.equal((await listNotes(project)).length, 2)
  assert.deepEqual(
    (await searchNotes(project, { query: "beta" })).map((note) => note.path),
    ["b.md"]
  )
})

test("sorts notes with common historical timestamp formats", async () => {
  const fs = new MemoryFileSystem({
    "/notes/.lotes": JSON.stringify({ assetsDir: "assets" }),
    "/notes/local.md": "---\ntags: []\ncreatedAt: 2026-06-20 00:00:00\nupdatedAt: 2026-06-21 09:00:00\ntrashedAt: null\n---\n\nlocal",
    "/notes/iso.md": "---\ntags: []\ncreatedAt: 2026-06-20T00:00:00.000Z\nupdatedAt: 2026-06-22T09:00:00.000Z\ntrashedAt: null\n---\n\niso",
    "/notes/date.md": "---\ntags: []\ncreatedAt: 2026-06-20\nupdatedAt: 2026-06-20\ntrashedAt: null\n---\n\ndate",
  })
  const project = await loadProject({ rootPath: "/notes", fs, clock: fixedClock })

  assert.deepEqual(
    (await listNotes(project)).map((note) => note.path),
    ["date.md", "iso.md", "local.md"]
  )
})

test("treats timestamp timezone suffixes as wall-clock text", () => {
  assert.deepEqual(parseTimestamp("2026-07-01T13:30:17.123Z"), {
    year: 2026,
    month: 7,
    day: 1,
    hour: 13,
    minute: 30,
    second: 17,
    millisecond: 123,
    hasTime: true,
  })
  assert.equal(compareTimestamps("2026-07-01T09:00:00+08:00", "2026-07-01 08:30:00", "desc"), -1)
  assert.equal(compareTimestamps("2026-07-01T09:00:00Z", "2026-07-01 10:00:00", "asc"), -1)
})

test("lists assets under assetsDir separately from notes", async () => {
  const fs = new MemoryFileSystem({
    "/notes/.lotes": JSON.stringify({ assetsDir: "resources" }),
    "/notes/resources/image.png": "png",
    "/notes/resources/docs/readme.pdf": "pdf",
    "/notes/note.md": "# note",
  })
  const project = await loadProject({ rootPath: "/notes", fs, clock: fixedClock })

  assert.deepEqual(
    (await listAssets(project)).map((asset) => asset.path),
    ["resources/docs/readme.pdf", "resources/image.png"]
  )
  assert.deepEqual(
    (await listNotes(project)).map((note) => note.path),
    ["note.md"]
  )
})

test("rejects paths that escape the project", async () => {
  const fs = new MemoryFileSystem({
    "/notes/.lotes": JSON.stringify({ assetsDir: "assets" }),
  })
  const project = await loadProject({ rootPath: "/notes", fs, clock: fixedClock })

  await assert.rejects(createNote(project, { path: "../escape.md" }), (error) => {
    assert.equal(error instanceof LotesError, true)
    assert.equal(error.code, "PATH_INVALID")
    return true
  })
})

class MemoryFileSystem {
  files = new Map()
  directories = new Set([""])

  constructor(files = {}) {
    for (const [path, content] of Object.entries(files)) {
      this.writeFileSync(path, content)
    }
  }

  async readFile(path) {
    const normalized = normalizeMemoryPath(path)
    const content = this.files.get(normalized)
    if (content === undefined) {
      throw new Error(`File not found: ${path}`)
    }
    return content
  }

  async writeFile(path, content) {
    this.writeFileSync(path, content)
  }

  async exists(path) {
    const normalized = normalizeMemoryPath(path)
    return this.files.has(normalized) || this.directories.has(normalized)
  }

  async readDir(path) {
    const normalized = normalizeMemoryPath(path)
    if (!this.directories.has(normalized)) {
      throw new Error(`Directory not found: ${path}`)
    }

    const entries = new Map()
    const prefix = normalized === "" ? "" : `${normalized}/`

    for (const directory of this.directories) {
      if (directory === normalized || !directory.startsWith(prefix)) {
        continue
      }
      const name = directory.slice(prefix.length).split("/")[0]
      if (name !== undefined && name !== "") {
        entries.set(name, { name, type: "directory" })
      }
    }

    for (const [file, content] of this.files) {
      if (!file.startsWith(prefix)) {
        continue
      }
      const rest = file.slice(prefix.length)
      const name = rest.split("/")[0]
      if (name !== undefined && name !== "" && !rest.includes("/")) {
        entries.set(name, { name, type: "file", size: content.length, mtimeMs: 1 })
      }
    }

    return [...entries.values()].sort((a, b) => a.name.localeCompare(b.name))
  }

  async mkdir(path) {
    this.ensureDirectory(normalizeMemoryPath(path))
  }

  async removeFile(path) {
    const normalized = normalizeMemoryPath(path)
    if (!this.files.delete(normalized)) {
      throw new Error(`File not found: ${path}`)
    }
  }

  writeFileSync(path, content) {
    const normalized = normalizeMemoryPath(path)
    const parent = parentDirectory(normalized)
    this.ensureDirectory(parent)
    this.files.set(normalized, content)
  }

  ensureDirectory(path) {
    if (path === "") {
      this.directories.add("")
      return
    }
    const parts = path.split("/")
    for (let index = 1; index <= parts.length; index += 1) {
      this.directories.add(parts.slice(0, index).join("/"))
    }
  }
}

function normalizeMemoryPath(path) {
  return path.replaceAll("\\", "/").replace(/\/+/g, "/").replace(/^\/+/, "").replace(/\/$/, "")
}

function parentDirectory(path) {
  const index = path.lastIndexOf("/")
  return index === -1 ? "" : path.slice(0, index)
}

function sequentialClock(timestamps) {
  let index = 0
  return {
    now() {
      const timestamp = timestamps[Math.min(index, timestamps.length - 1)]
      index += 1
      return new Date(...timestamp)
    },
  }
}
