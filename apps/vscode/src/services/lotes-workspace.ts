import * as path from "node:path"

import {
  createNote,
  deleteNotePermanently,
  initProject,
  listAssets,
  listNotes,
  loadProject,
  readNote,
  refreshNotes,
  restoreNote,
  trashNote,
  updateNoteFrontmatter,
  updateNoteMeta,
  type AssetSummary,
  type LotesProject,
  type NoteDocument,
  type NoteSummary,
} from "@lotes/core"
import { createNodeFileSystem, detectProjectRoot, watchProject, type ProjectWatcher } from "@lotes/node"
import type { LibraryFilter, LibraryNode, LibrarySort } from "@lotes/ui/lotes/types"
import * as vscode from "vscode"

import type { LibraryState, MetaState } from "../protocol.js"

type WorkspaceListener = () => void

export class LotesWorkspace implements vscode.Disposable {
  private readonly fs = createNodeFileSystem()
  private readonly listeners = new Set<WorkspaceListener>()
  private project: LotesProject | null = null
  private watcher: ProjectWatcher | null = null
  private notes: NoteSummary[] = []
  private assets: AssetSummary[] = []
  private selectedNote: NoteDocument | NoteSummary | null = null
  private filter: LibraryFilter = { type: "all" }
  private sort: LibrarySort = "updateAtDesc"
  private status: "idle" | "loading" | "error" = "idle"
  private errorMessage: string | undefined

  constructor(private readonly context: vscode.ExtensionContext) {}

  onDidChange(listener: WorkspaceListener): vscode.Disposable {
    this.listeners.add(listener)
    return { dispose: () => this.listeners.delete(listener) }
  }

  dispose() {
    void this.watcher?.close()
    this.listeners.clear()
  }

  getLibraryState(): LibraryState {
    const filteredNotes = filterNotes(this.notes, this.filter)
    return {
      allNotesCount: this.notes.filter((note) => note.trashedAt === null).length,
      trashCount: this.notes.filter((note) => note.trashedAt !== null).length,
      assetsCount: this.assets.length,
      directories: buildDirectories(this.notes),
      tags: buildTags(this.notes),

      notes: filteredNotes,
      filter: this.filter,
      sort: this.sort,
      selectedNotePath: getSelectedPath(this.selectedNote),
    }
  }

  getMetaState(): MetaState {
    return {}
  }

  async load() {
    await this.runWithStatus(async () => {
      const rootPath = await this.findProjectRoot()
      if (!rootPath) {
        this.project = null
        this.notes = []
        this.assets = []
        this.selectedNote = null
        this.errorMessage = "No Lotes project found. Run Initialize Lotes Project."
        return
      }

      this.project = await loadProject({ rootPath, fs: this.fs })
      this.startWatcher(rootPath)
      await this.reloadProjectData()
    })
  }

  async initProject() {
    const folder = getPrimaryWorkspaceFolder()
    if (!folder) {
      void vscode.window.showErrorMessage("Open a workspace folder before initializing Lotes.")
      return
    }

    await this.runWithStatus(async () => {
      this.project = await initProject({ rootPath: folder.uri.fsPath, fs: this.fs })
      this.startWatcher(folder.uri.fsPath)
      await this.reloadProjectData()
    })
  }

  async refresh(options: { silent?: boolean } = {}) {
    if (!this.project) {
      await this.load()
      return
    }

    if (options.silent) {
      await this.runSilently(async () => {
        await refreshNotes(this.project!)
        await this.reloadProjectData({ keepSelectedDocument: true })
      })
      return
    }

    await this.runWithStatus(async () => {
      await refreshNotes(this.project!)
      await this.reloadProjectData({ keepSelectedDocument: true })
    })
  }

  async selectFilter(filter: LibraryFilter) {
    this.filter = filter
    this.emitChange()
  }

  async createNoteFromCommand() {
    const title = await vscode.window.showInputBox({ prompt: "Note title", value: "Untitled" })
    if (!title) {
      return
    }

    const folder = this.filter.type === "directory" ? this.filter.folder : undefined
    await this.createNote(folder === undefined ? { title } : { title, folder })
  }

  async createNote(input: { title: string; folder?: string; tags?: string[] }) {
    await this.withProject(async (project) => {
      const notePath = buildNotePath(input.title, input.folder)
      const created = await createNote(project, {
        path: notePath,
        body: `# ${input.title}\n`,
        ...(input.tags?.length ? { meta: { tags: input.tags } } : {}),
      })
      await this.reloadProjectData()
      await this.openNote(created.summary.path)
    })
  }

  async openNote(notePath: string) {
    await this.withProject(
      async (project) => {
        this.selectedNote = await readNote(project, notePath)
        this.emitChange()

        const uri = vscode.Uri.file(path.join(project.rootPath, notePath))
        const document = await vscode.workspace.openTextDocument(uri)
        await vscode.window.showTextDocument(document, { preview: false })
      },
      { showStatus: false }
    )
  }

  async openAsset(assetPath: string) {
    await this.withProject(async (project) => {
      const uri = vscode.Uri.file(path.join(project.rootPath, assetPath))
      await vscode.commands.executeCommand("vscode.open", uri)
    })
  }

  async updateSelectedTags(tags: string[]) {
    const selectedPath = getSelectedPath(this.selectedNote)
    if (!selectedPath) {
      return
    }

    await this.withProject(async (project) => {
      this.selectedNote = await updateNoteMeta(project, selectedPath, { tags })
      await this.reloadProjectData({ keepSelectedDocument: true })
    })
  }

  async updateSelectedCustomField(key: string, value: unknown) {
    const selectedPath = getSelectedPath(this.selectedNote)
    if (!selectedPath || isSystemMetaField(key)) {
      return
    }

    await this.withProject(async (project) => {
      this.selectedNote = await updateNoteMeta(project, selectedPath, { [key]: value })
      await this.reloadProjectData({ keepSelectedDocument: true })
    })
  }

  async updateSelectedSystemField(key: "tags" | "createdAt" | "updatedAt" | "trashedAt", value: unknown) {
    const selectedPath = getSelectedPath(this.selectedNote)
    if (!selectedPath) {
      return
    }

    const patch = buildSystemMetaPatch(key, value)
    if (!patch) {
      return
    }

    await this.withProject(async (project) => {
      this.selectedNote = await updateNoteFrontmatter(project, selectedPath, patch)
      await this.reloadProjectData({ keepSelectedDocument: true })
    })
  }

  async trashSelectedNote() {
    const selectedPath = getSelectedPath(this.selectedNote)
    if (!selectedPath) {
      return
    }

    await this.withProject(async (project) => {
      this.selectedNote = await trashNote(project, selectedPath)
      this.filter = { type: "trash" }
      await this.reloadProjectData({ keepSelectedDocument: true })
    })
  }

  async restoreSelectedNote() {
    const selectedPath = getSelectedPath(this.selectedNote)
    if (!selectedPath) {
      return
    }

    await this.withProject(async (project) => {
      this.selectedNote = await restoreNote(project, selectedPath)
      this.filter = { type: "all" }
      await this.reloadProjectData({ keepSelectedDocument: true })
    })
  }

  async deleteSelectedNotePermanently() {
    const selectedPath = getSelectedPath(this.selectedNote)
    if (!selectedPath) {
      return
    }

    const confirmed = await vscode.window.showWarningMessage("Delete this note permanently?", { modal: true }, "Delete")
    if (confirmed !== "Delete") {
      return
    }

    await this.withProject(async (project) => {
      await deleteNotePermanently(project, selectedPath)
      this.selectedNote = null
      await this.reloadProjectData()
    })
  }

  revealSelectedNote() {
    const selectedPath = getSelectedPath(this.selectedNote)
    if (!selectedPath) {
      return
    }

    const summary = this.notes.find((note) => note.path === selectedPath)
    if (summary?.folder) {
      this.filter = { type: "directory", folder: summary.folder }
    } else {
      this.filter = { type: "all" }
    }
    this.emitChange()
  }

  private async findProjectRoot(): Promise<string | null> {
    const folder = getPrimaryWorkspaceFolder()
    if (!folder) {
      return null
    }

    return detectProjectRoot({ startPath: folder.uri.fsPath })
  }

  private async reloadProjectData(options: { keepSelectedDocument?: boolean } = {}) {
    if (!this.project) {
      return
    }

    this.notes = await listNotes(this.project, { status: "all" })
    this.assets = await listAssets(this.project)

    const selectedPath = getSelectedPath(this.selectedNote)
    if (selectedPath) {
      const summary = this.notes.find((note) => note.path === selectedPath) ?? null
      if (summary && options.keepSelectedDocument && "body" in (this.selectedNote ?? {})) {
        this.selectedNote = await readNote(this.project, selectedPath)
      } else {
        this.selectedNote = summary
      }
    }
  }

  private async runWithStatus(work: () => Promise<void>) {
    this.status = "loading"
    this.errorMessage = undefined
    this.emitChange()

    try {
      await work()
      if (!this.errorMessage) {
        this.status = "idle"
      } else {
        this.status = "error"
      }
    } catch (error) {
      this.status = "error"
      this.errorMessage = error instanceof Error ? error.message : String(error)
      void vscode.window.showErrorMessage(this.errorMessage)
    } finally {
      this.emitChange()
    }
  }

  private async runSilently(work: () => Promise<void>) {
    try {
      await work()
      this.status = "idle"
      this.errorMessage = undefined
    } catch (error) {
      this.status = "error"
      this.errorMessage = error instanceof Error ? error.message : String(error)
    } finally {
      this.emitChange()
    }
  }

  private async withProject(work: (project: LotesProject) => Promise<void>, options: { showStatus?: boolean } = {}) {
    if (!this.project) {
      await this.load()
    }

    if (!this.project) {
      void vscode.window.showErrorMessage("No Lotes project is loaded.")
      return
    }

    if (options.showStatus === false) {
      await this.runSilently(async () => work(this.project!))
      return
    }

    await this.runWithStatus(async () => work(this.project!))
  }

  private startWatcher(rootPath: string) {
    void this.watcher?.close()
    this.watcher = watchProject({ rootPath }, () => {
      void this.refresh({ silent: true })
    })
    this.context.subscriptions.push({ dispose: () => void this.watcher?.close() })
  }

  private emitChange() {
    for (const listener of this.listeners) {
      listener()
    }
  }
}

function getPrimaryWorkspaceFolder(): vscode.WorkspaceFolder | undefined {
  return vscode.workspace.workspaceFolders?.[0]
}

function getSelectedPath(note: NoteDocument | NoteSummary | null): string | null {
  if (!note) {
    return null
  }

  return "summary" in note ? note.summary.path : note.path
}

function buildDirectories(notes: NoteSummary[]): LibraryNode[] {
  interface MutableDirectoryNode extends Omit<LibraryNode, "children"> {
    children: MutableDirectoryNode[]
  }

  const roots: MutableDirectoryNode[] = []
  const byPath = new Map<string, MutableDirectoryNode>()

  for (const note of notes.filter((entry) => entry.trashedAt === null)) {
    if (!note.folder) {
      continue
    }

    const parts = note.folder.split("/").filter(Boolean)
    let currentPath = ""
    let currentLevel = roots

    for (const part of parts) {
      currentPath = currentPath ? `${currentPath}/${part}` : part
      let node = byPath.get(currentPath)
      if (!node) {
        node = { key: currentPath, name: part, count: 0, children: [] }
        byPath.set(currentPath, node)
        currentLevel.push(node)
      }
      node.count += 1
      currentLevel = node.children
    }
  }

  return sortDirectories(roots)
}

function sortDirectories(nodes: Array<LibraryNode & { children: LibraryNode[] | null }>): LibraryNode[] {
  return nodes
    .map((node) => {
      const children = node.children && node.children.length > 0 ? sortDirectories(node.children) : []
      return { key: node.key, name: node.name, count: node.count, children }
    })
    .sort((left, right) => left.name.localeCompare(right.name))
}

function buildTags(notes: NoteSummary[]): LibraryNode[] {
  const counts = new Map<string, number>()
  for (const note of notes.filter((entry) => entry.trashedAt === null)) {
    for (const tag of note.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1)
    }
  }

  return [...counts.entries()].map(([tag, count]) => ({ key: tag, name: tag, count, children: null })).sort((left, right) => left.key.localeCompare(right.key))
}

function isSystemMetaField(key: string): boolean {
  return ["tags", "createdAt", "updatedAt", "trashedAt"].includes(key)
}

function buildSystemMetaPatch(key: "tags" | "createdAt" | "updatedAt" | "trashedAt", value: unknown): Record<string, unknown> | null {
  if (key === "tags") {
    return Array.isArray(value) ? { tags: value.filter((tag): tag is string => typeof tag === "string") } : null
  }

  if (key === "trashedAt") {
    return value === null || typeof value === "string" ? { trashedAt: value } : null
  }

  return typeof value === "string" && value.trim() ? { [key]: value } : null
}

function filterNotes(notes: NoteSummary[], filter: LibraryFilter): NoteSummary[] {
  let tempNotes = null
  switch (filter.type) {
    case "all":
      tempNotes = notes.filter((note) => note.trashedAt === null)
      break
    case "trash":
      tempNotes = notes.filter((note) => note.trashedAt !== null)
      break
    case "assets":
      tempNotes = notes
      break
    case "directory":
      tempNotes = notes.filter((note) => note.trashedAt === null && note.folder === filter.folder)
      break
    case "tag":
      tempNotes = notes.filter((note) => note.trashedAt === null && note.tags.includes(filter.tag))
      break
  }
  const query = (filter.query ?? "").trim().toLocaleLowerCase()
  return tempNotes.filter((note) => [note.title, note.excerpt, note.folder, ...note.tags].some((value) => value.toLocaleLowerCase().includes(query)))
}

function buildNotePath(title: string, folder?: string): string {
  const filename = `${slugify(title)}.md`
  return folder ? `${folder}/${filename}` : filename
}

function slugify(value: string): string {
  const slug = value
    .trim()
    .toLocaleLowerCase()
    .replace(/[^a-z0-9\-_\s]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")

  return slug || "untitled"
}
