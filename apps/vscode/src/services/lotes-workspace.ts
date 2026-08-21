import * as path from "node:path"

import {
  compareTimestamps,
  createNote,
  deleteNotePermanently,
  initProject,
  isNoteSystemMetaField,
  listAssets,
  listNotes,
  loadProject,
  nowLocalTimestamp,
  parseMarkdown,
  readNote,
  refreshNotes,
  restoreNote as restoreNoteFromTrash,
  serializeMarkdown,
  trashNote as moveNoteToTrash,
  type AssetSummary,
  type LotesProject,
  type NoteDocument,
  type NoteSummary,
} from "@lotes/core"
import { createNodeFileSystem, detectProjectRoot, importAsset, watchProject, type ProjectWatcher } from "@lotes/node"
import type { AssetImportData, LibraryFilter, LibraryNode, LibrarySort, MetaField } from "@lotes/ui/lotes/types"
import * as vscode from "vscode"

import type { LibraryState, MetaState } from "../protocol.js"
import { findAssetLinkReplacements } from "./asset-links.js"

type WorkspaceListener = () => void

export interface PastedAssetInput {
  name: string
  bytes: Uint8Array
}

export interface WorkspaceAssetImport {
  path: string
  name: string
  mediaType: string | null
}

type AssetImportSource =
  | { kind: "file"; sourcePath: string }
  | { kind: "bytes"; name: string; bytes: Uint8Array }

export class LotesWorkspace implements vscode.Disposable {
  private readonly fs = createNodeFileSystem()
  private readonly listeners = new Set<WorkspaceListener>()
  private project: LotesProject | null = null
  private watcher: ProjectWatcher | null = null
  private notes: NoteSummary[] = []
  private assets: AssetSummary[] = []
  private directoryPaths: string[] = []
  private selectedNote: NoteDocument | NoteSummary | null = null
  private filter: LibraryFilter = { type: "all" }
  private sort: LibrarySort = "createAtDesc"
  private status: "idle" | "loading" | "error" = "idle"
  private errorMessage: string | undefined
  private metaErrorMessage: string | undefined
  private metaSavingKey: string | undefined
  private selectedWords = 0
  private selectedSize = 0
  private activeEditorGeneration = 0
  private projectDataGeneration = 0
  private metaMutationQueue: Promise<void> = Promise.resolve()
  private noteIndexQueue: Promise<void> = Promise.resolve()
  private suppressMetaMutationChanges = false

  constructor(private readonly context: vscode.ExtensionContext) {
    context.subscriptions.push(
      vscode.window.onDidChangeActiveTextEditor(() => void this.syncActiveEditor()),
      vscode.workspace.onDidChangeTextDocument((event) => this.handleDocumentChange(event.document)),
      vscode.workspace.onDidSaveTextDocument((document) => void this.handleDocumentSave(document))
    )
  }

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
      directories: buildDirectories(this.directoryPaths, this.notes),
      tags: buildTags(this.notes),

      notes: sortNotes(filteredNotes, this.sort),
      assets: filterAssets(this.assets, this.filter),
      filter: this.filter,
      sort: this.sort,
      selectedNotePath: getSelectedPath(this.selectedNote),
    }
  }

  getMetaState(): MetaState {
    const document = "body" in (this.selectedNote ?? {}) ? (this.selectedNote as NoteDocument) : null
    const activeDocument = this.getActiveDocumentForSelected()
    const isDirty = activeDocument?.isDirty === true

    return {
      projectLoaded: this.project !== null,
      note: document
        ? {
            path: document.summary.path,
            title: document.summary.title,
            tags: document.summary.tags,
            createdAt: document.summary.createdAt,
            updatedAt: document.summary.updatedAt,
            trashedAt: document.summary.trashedAt,
            words: this.selectedWords,
            size: this.selectedSize,
          }
        : null,
      fields: document ? buildMetaFields(this.project?.config.schema, document.frontmatter) : [],
      tags: [...new Set(this.notes.flatMap((note) => note.tags))].sort((left, right) => left.localeCompare(right)),
      status: this.status,
      ...(this.metaErrorMessage || this.errorMessage ? { errorMessage: this.metaErrorMessage ?? this.errorMessage } : {}),
      readonly: !document || !activeDocument || isDirty,
      ...(!document
        ? {}
        : !activeDocument
          ? { readonlyReason: "Open this note in the active editor to edit metadata." }
          : isDirty
            ? { readonlyReason: "Save the note before editing metadata to avoid overwriting unsaved content." }
            : {}),
      ...(this.metaSavingKey ? { savingKey: this.metaSavingKey } : {}),
    }
  }

  async load() {
    await this.runWithStatus(async () => {
      const rootPath = await this.findProjectRoot()
      if (!rootPath) {
        this.project = null
        this.notes = []
        this.assets = []
        this.directoryPaths = []
        this.selectedNote = null
        this.errorMessage = "No Lotes project found. Run Initialize Lotes Project."
        return
      }

      this.project = await loadProject({ rootPath, fs: this.fs })
      this.startWatcher(rootPath)
      await this.reloadProjectData()
      await this.syncActiveEditor()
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
      await this.syncActiveEditor()
    })
  }

  async refresh(options: { silent?: boolean } = {}) {
    if (!this.project) {
      await this.load()
      return
    }

    if (options.silent) {
      await this.runSilently(async () => {
        await this.refreshNoteIndex(this.project!)
        await this.reloadProjectData({ keepSelectedDocument: true })
        await this.syncActiveEditor()
      })
      return
    }

    await this.runWithStatus(async () => {
      this.project = await loadProject({ rootPath: this.project!.rootPath, fs: this.fs })
      await this.refreshNoteIndex(this.project!)
      await this.reloadProjectData({ keepSelectedDocument: true })
      await this.syncActiveEditor()
    })
  }

  async selectFilter(filter: LibraryFilter) {
    this.filter = filter
    await vscode.commands.executeCommand("setContext", "lotes.libraryFilter", filter.type)
    this.emitChange()
  }

  selectSort(sort: LibrarySort) {
    this.sort = sort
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
      const title = validateNoteTitle(input.title)
      const notePath = buildNotePath(title, input.folder)
      const created = await createNote(project, {
        path: notePath,
        body: `# ${title}\n`,
        ...(input.tags?.length ? { meta: { tags: input.tags } } : {}),
      })
      await this.reloadProjectData()
      await this.openNote(created.summary.path)
    })
  }

  async createDirectory(parentPath: string | null, name: string) {
    await this.withProject(async (project) => {
      const parent = parentPath === null ? "" : normalizeDirectoryPath(parentPath)
      if (parent && !this.directoryPaths.includes(parent)) {
        throw new Error("The parent directory no longer exists.")
      }
      this.assertManagedDirectory(parent)

      const segment = validateDirectoryName(name)
      const target = parent ? `${parent}/${segment}` : segment
      this.assertManagedDirectory(target)
      const targetPath = path.join(project.rootPath, ...target.split("/"))
      if (await project.fs.exists(targetPath)) {
        throw new Error(`A file or directory named "${segment}" already exists.`)
      }

      await project.fs.mkdir(targetPath)
      await this.reloadProjectData({ keepSelectedDocument: true })
    })
  }

  async renameDirectory(directoryPath: string, name: string) {
    await this.withProject(async (project) => {
      const source = normalizeDirectoryPath(directoryPath)
      if (!source || !this.directoryPaths.includes(source)) {
        throw new Error("The directory no longer exists.")
      }
      this.assertManagedDirectory(source, { allowAssetsAncestor: false })

      const segment = validateDirectoryName(name)
      const parent = source.includes("/") ? source.slice(0, source.lastIndexOf("/")) : ""
      const target = parent ? `${parent}/${segment}` : segment
      if (target === source) {
        return
      }
      this.assertManagedDirectory(target)

      const oldUri = vscode.Uri.file(path.join(project.rootPath, ...source.split("/")))
      const newUri = vscode.Uri.file(path.join(project.rootPath, ...target.split("/")))
      const targetExists = await project.fs.exists(newUri.fsPath)
      const caseOnlyRename = isCaseInsensitivePlatform() && source.toLowerCase() === target.toLowerCase()
      if (targetExists && !caseOnlyRename) {
        throw new Error(`A file or directory named "${segment}" already exists.`)
      }
      await applyFileRename(oldUri, newUri, "directory")

      if (this.filter.type === "directory" && (this.filter.folder === source || this.filter.folder.startsWith(`${source}/`))) {
        this.filter = { ...this.filter, folder: `${target}${this.filter.folder.slice(source.length)}` }
      }
      await this.refreshNoteIndex(project)
      this.startWatcher(project.rootPath)
      await this.reloadProjectData({ keepSelectedDocument: true })
      await this.syncActiveEditor()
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

  async renameNote(notePath: string, title: string) {
    await this.enqueueMetaWork(async () => {
      await this.withProject(async (project) => {
        const source = this.notes.find((note) => note.path === notePath)
        if (!source) {
          throw new Error("The note no longer exists.")
        }

        const nextTitle = validateNoteTitle(title)
        const target = source.folder ? `${source.folder}/${nextTitle}.md` : `${nextTitle}.md`
        if (target === source.path) {
          return
        }

        const oldUri = vscode.Uri.file(path.join(project.rootPath, ...source.path.split("/")))
        const newUri = vscode.Uri.file(path.join(project.rootPath, ...target.split("/")))
        const caseOnlyRename = isCaseInsensitivePlatform() && source.path.toLowerCase() === target.toLowerCase()
        if ((await project.fs.exists(newUri.fsPath)) && !caseOnlyRename) {
          throw new Error(`A note named "${nextTitle}" already exists in this directory.`)
        }

        await applyFileRename(oldUri, newUri, "note")
        await this.refreshNoteIndex(project)
        await this.reloadProjectData({ keepSelectedDocument: true })
        await this.syncActiveEditor()
      })
    })
  }

  async trashNoteFromLibrary(notePath: string) {
    await this.updateNoteTrashState(notePath, false)
  }

  async restoreNoteFromLibrary(notePath: string) {
    await this.updateNoteTrashState(notePath, true)
  }

  async deleteNotePermanentlyFromLibrary(notePath: string) {
    await this.enqueueMetaWork(async () => {
      await this.withProject(async (project) => {
        const note = this.notes.find((entry) => entry.path === notePath)
        if (!note || note.trashedAt === null) {
          throw new Error("Only notes in Trash can be permanently deleted.")
        }

        await this.saveAndCloseNoteBeforePermanentDelete(note.path)
        await deleteNotePermanently(project, note.path)
        await this.refreshNoteIndex(project)
        await this.reloadProjectData()
        await this.syncActiveEditor()
      })
    })
  }

  async openAsset(assetPath: string) {
    await this.withProject(async (project) => {
      const asset = this.requireAsset(assetPath)
      const uri = vscode.Uri.file(path.join(project.rootPath, ...asset.path.split("/")))
      await vscode.commands.executeCommand("vscode.open", uri)
    })
  }

  async importAssetsFromPicker() {
    const uris = await vscode.window.showOpenDialog({
      canSelectFiles: true,
      canSelectFolders: false,
      canSelectMany: true,
      openLabel: "Import assets",
    })
    if (!uris?.length) {
      return
    }

    await this.withProject(async (project) => {
      await this.importAssets(project, uris.map((uri) => ({ kind: "file" as const, sourcePath: uri.fsPath })))
    })
  }

  async importAssetData(files: AssetImportData[]) {
    if (files.length === 0) {
      return
    }

    await this.withProject(async (project) => {
      await this.importAssets(
        project,
        files.map((file) => ({ kind: "bytes" as const, name: file.name, bytes: Uint8Array.from(file.bytes) }))
      )
    })
  }

  async importPastedAssets(files: readonly PastedAssetInput[]): Promise<WorkspaceAssetImport[]> {
    if (!this.project) {
      await this.load()
    }
    if (!this.project) {
      throw new Error("No Lotes project is loaded.")
    }

    const imported = await this.importAssets(
      this.project,
      files.map((file) => ({ kind: "bytes" as const, name: file.name, bytes: file.bytes }))
    )
    this.emitChange()
    return imported
  }

  getManagedNotePath(uri: vscode.Uri): string | null {
    if (!this.project || uri.scheme !== "file") {
      return null
    }
    const relative = path.relative(this.project.rootPath, uri.fsPath).split(path.sep).join("/")
    return this.notes.some((note) => note.path === relative) ? relative : null
  }

  async renameAsset(assetPath: string, name: string) {
    await this.withProject(async (project) => {
      const asset = this.requireAsset(assetPath)
      const nextName = validateAssetName(name)
      const targetPath = asset.folder ? `${asset.folder}/${nextName}` : nextName
      if (targetPath === asset.path) {
        return
      }

      const sourceUri = vscode.Uri.file(path.join(project.rootPath, ...asset.path.split("/")))
      const targetUri = vscode.Uri.file(path.join(project.rootPath, ...targetPath.split("/")))
      const caseOnlyRename = isCaseInsensitivePlatform() && asset.path.toLowerCase() === targetPath.toLowerCase()
      if ((await project.fs.exists(targetUri.fsPath)) && !caseOnlyRename) {
        throw new Error(`An asset named "${nextName}" already exists in this directory.`)
      }

      const edit = new vscode.WorkspaceEdit()
      edit.renameFile(sourceUri, targetUri, { overwrite: false })
      for (const note of this.notes) {
        const noteUri = vscode.Uri.file(path.join(project.rootPath, ...note.path.split("/")))
        const document = await vscode.workspace.openTextDocument(noteUri)
        for (const replacement of findAssetLinkReplacements(document.getText(), note.path, asset.path, targetPath)) {
          edit.replace(noteUri, new vscode.Range(document.positionAt(replacement.start), document.positionAt(replacement.end)), replacement.replacement)
        }
      }

      if (!(await vscode.workspace.applyEdit(edit))) {
        throw new Error("VS Code could not rename the asset and update its references.")
      }
      await this.refreshNoteIndex(project)
      await this.reloadProjectData({ keepSelectedDocument: true })
      await this.syncActiveEditor()
    })
  }

  async copyAssetPath(assetPath: string) {
    await this.withProject(
      async () => {
        const asset = this.requireAsset(assetPath)
        await vscode.env.clipboard.writeText(asset.path)
      },
      { showStatus: false }
    )
  }

  async deleteAssetPermanently(assetPath: string) {
    await this.withProject(async (project) => {
      const asset = this.requireAsset(assetPath)
      const uri = vscode.Uri.file(path.join(project.rootPath, ...asset.path.split("/")))
      await this.saveAndCloseFileBeforePermanentDelete(uri, asset.path)
      await vscode.workspace.fs.delete(uri, { recursive: false, useTrash: false })
      await this.reloadProjectData({ keepSelectedDocument: true })
    })
  }

  private async importAssets(project: LotesProject, sources: readonly AssetImportSource[]): Promise<WorkspaceAssetImport[]> {
    const targetDir = path.join(project.rootPath, ...project.config.assetsDir.split("/"))
    await project.fs.mkdir(targetDir)
    const imported: WorkspaceAssetImport[] = []

    for (const source of sources) {
      const result = await importAsset(
        source.kind === "file"
          ? { kind: "file", sourcePath: source.sourcePath, targetDir }
          : { kind: "bytes", bytes: source.bytes, preferredName: source.name, targetDir },
        { naming: "dedupe" }
      )
      imported.push({
        path: `${project.config.assetsDir}/${result.filename}`,
        name: result.filename,
        mediaType: result.mediaType,
      })
    }

    await this.reloadProjectData({ keepSelectedDocument: true })
    return imported
  }

  private requireAsset(assetPath: string): AssetSummary {
    const asset = this.assets.find((entry) => entry.path === assetPath)
    if (!asset) {
      throw new Error("The asset no longer exists.")
    }
    return asset
  }

  async updateSelectedTags(tags: string[], expectedPath: string) {
    const selectedPath = getSelectedPath(this.selectedNote)
    if (!selectedPath || selectedPath !== expectedPath) {
      return
    }

    const normalized = [...new Set(tags.map((tag) => tag.trim()).filter(Boolean))]
    await this.enqueueMetaMutation("tags", selectedPath, () => ({ patch: { tags: normalized } }))
  }

  async updateSelectedCustomField(key: string, value: unknown, expectedPath: string) {
    const selectedPath = getSelectedPath(this.selectedNote)
    if (!selectedPath || selectedPath !== expectedPath || isNoteSystemMetaField(key)) {
      return
    }

    const field = this.getSelectedMetaField(key)
    if (!field) {
      return
    }
    const error = validateMetaField(field, value)
    if (error) {
      this.metaErrorMessage = error
      this.emitChange()
      return
    }

    await this.enqueueMetaMutation(key, selectedPath, () => ({ patch: { [key]: value } }))
  }

  async removeSelectedCustomField(key: string, expectedPath: string) {
    const selectedPath = getSelectedPath(this.selectedNote)
    const field = this.getSelectedMetaField(key)
    if (!selectedPath || selectedPath !== expectedPath || !field || isNoteSystemMetaField(key) || field.required) {
      return
    }

    await this.enqueueMetaMutation(key, selectedPath, () => ({ patch: {}, remove: key }))
  }

  async trashSelectedNote(expectedPath: string) {
    const selectedPath = getSelectedPath(this.selectedNote)
    if (!selectedPath || selectedPath !== expectedPath) {
      return
    }

    this.filter = { type: "trash" }
    void vscode.commands.executeCommand("setContext", "lotes.libraryFilter", "trash")
    await this.enqueueMetaMutation("actions", selectedPath, (timestamp) => ({ patch: { trashedAt: timestamp } }))
  }

  async restoreSelectedNote(expectedPath: string) {
    const selectedPath = getSelectedPath(this.selectedNote)
    if (!selectedPath || selectedPath !== expectedPath) {
      return
    }

    this.filter = { type: "all" }
    void vscode.commands.executeCommand("setContext", "lotes.libraryFilter", "all")
    await this.enqueueMetaMutation("actions", selectedPath, () => ({ patch: { trashedAt: null } }))
  }

  async deleteSelectedNotePermanently(expectedPath: string) {
    const selectedPath = getSelectedPath(this.selectedNote)
    if (!selectedPath || selectedPath !== expectedPath) {
      return
    }

    await this.enqueuePermanentDelete(selectedPath)
  }

  revealSelectedNote() {
    const selectedPath = getSelectedPath(this.selectedNote)
    if (!selectedPath) {
      return
    }

    const summary = this.notes.find((note) => note.path === selectedPath)
    if (summary?.folder) {
      this.filter = { type: "directory", folder: summary.folder }
      void vscode.commands.executeCommand("setContext", "lotes.libraryFilter", "directory")
    } else {
      this.filter = { type: "all" }
      void vscode.commands.executeCommand("setContext", "lotes.libraryFilter", "all")
    }
    this.emitChange()
  }

  private async updateNoteTrashState(notePath: string, restore: boolean) {
    await this.withProject(async (project) => {
      const note = this.notes.find((entry) => entry.path === notePath)
      if (!note) {
        throw new Error("The note no longer exists.")
      }
      if (restore ? note.trashedAt === null : note.trashedAt !== null) {
        return
      }

      const uri = vscode.Uri.file(path.join(project.rootPath, ...note.path.split("/")))
      const openDocument = vscode.workspace.textDocuments.find((document) => document.uri.toString() === uri.toString())
      if (openDocument) {
        const isActiveSelected = this.getActiveDocumentForSelected() === openDocument && getSelectedPath(this.selectedNote) === note.path
        if (!isActiveSelected) {
          throw new Error(`Activate ${note.title} before changing its Trash state.`)
        }
        await this.enqueueMetaMutation("actions", note.path, (timestamp) => ({ patch: { trashedAt: restore ? null : timestamp } }))
        return
      }

      await this.enqueueMetaWork(async () => {
        if (restore) {
          await restoreNoteFromTrash(project, note.path)
        } else {
          await moveNoteToTrash(project, note.path)
        }
        await this.refreshNoteIndex(project)
        await this.reloadProjectData({ keepSelectedDocument: true })
        await this.syncActiveEditor()
      })
    })
  }

  private async refreshNoteIndex(project: LotesProject): Promise<void> {
    await this.enqueueNoteIndex(async () => {
      await refreshNotes(project)
    })
  }

  private listAllNotes(project: LotesProject): Promise<NoteSummary[]> {
    return this.enqueueNoteIndex(() => listNotes(project, { status: "all" }))
  }

  private async enqueueNoteIndex<T>(work: () => Promise<T>): Promise<T> {
    const queued = this.noteIndexQueue.then(work, work)
    this.noteIndexQueue = queued.then(
      () => undefined,
      () => undefined
    )
    return queued
  }

  private async enqueueMetaWork(work: () => Promise<void>): Promise<void> {
    const queued = this.metaMutationQueue.then(work, work)
    this.metaMutationQueue = queued.catch(() => undefined)
    await queued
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

    const generation = this.activeEditorGeneration
    const dataGeneration = ++this.projectDataGeneration
    const selectedPath = getSelectedPath(this.selectedNote)
    const [notes, assets, directoryPaths] = await Promise.all([this.listAllNotes(this.project), listAssets(this.project), scanManagedDirectories(this.project)])
    if (dataGeneration !== this.projectDataGeneration) {
      return
    }
    this.notes = notes
    this.assets = assets
    this.directoryPaths = directoryPaths
    if (generation !== this.activeEditorGeneration || selectedPath !== getSelectedPath(this.selectedNote)) {
      return
    }
    if (selectedPath) {
      const summary = this.notes.find((note) => note.path === selectedPath) ?? null
      if (summary && options.keepSelectedDocument && "body" in (this.selectedNote ?? {})) {
        const selectedNote = await readNote(this.project, selectedPath)
        if (generation === this.activeEditorGeneration && selectedPath === getSelectedPath(this.selectedNote)) {
          this.selectedNote = selectedNote
        }
      } else {
        this.selectedNote = summary
      }
    }
  }

  private async syncActiveEditor() {
    if (!this.project) {
      return
    }

    const generation = ++this.activeEditorGeneration
    const editor = vscode.window.activeTextEditor
    const notePath = editor ? this.getProjectNotePath(editor.document) : null
    if (!notePath) {
      const isMarkdown = editor?.document.languageId === "markdown" || editor?.document.uri.path.toLowerCase().endsWith(".md")
      if (!isMarkdown) {
        this.emitChange()
        return
      }

      this.selectedNote = null
      this.selectedWords = 0
      this.selectedSize = 0
      this.emitChange()
      return
    }

    try {
      const selectedNote = await readNote(this.project, notePath)
      const size = await this.readFileSize(editor!.document.uri)
      if (generation !== this.activeEditorGeneration) {
        return
      }
      this.selectedNote = selectedNote
      this.selectedWords = countWords(extractMarkdownBody(editor!.document.getText()))
      this.selectedSize = size
      this.metaErrorMessage = undefined
    } catch (error) {
      if (generation !== this.activeEditorGeneration) {
        return
      }
      this.selectedNote = null
      this.metaErrorMessage = error instanceof Error ? error.message : String(error)
    }
    this.emitChange()
  }

  private handleDocumentChange(document: vscode.TextDocument) {
    if (this.getProjectNotePath(document) !== getSelectedPath(this.selectedNote)) {
      return
    }
    this.selectedWords = countWords(extractMarkdownBody(document.getText()))
    this.emitChange()
  }

  private async handleDocumentSave(document: vscode.TextDocument) {
    const generation = this.activeEditorGeneration
    const notePath = this.getProjectNotePath(document)
    if (!this.project || notePath !== getSelectedPath(this.selectedNote)) {
      return
    }

    await this.runSilently(async () => {
      const selectedNote = await readNote(this.project!, notePath!)
      const size = await this.readFileSize(document.uri)
      if (generation !== this.activeEditorGeneration || notePath !== getSelectedPath(this.selectedNote)) {
        return
      }
      this.selectedNote = selectedNote
      this.selectedWords = countWords(selectedNote.body)
      this.selectedSize = size
      await this.reloadProjectData({ keepSelectedDocument: true })
    })
  }

  private getProjectNotePath(document: vscode.TextDocument): string | null {
    if (!this.project || document.uri.scheme !== "file") {
      return null
    }

    const relativePath = path.relative(this.project.rootPath, document.uri.fsPath).replaceAll(path.sep, "/")
    if (relativePath.startsWith("../") || path.isAbsolute(relativePath) || !relativePath.toLowerCase().endsWith(".md")) {
      return null
    }
    return this.notes.some((note) => note.path === relativePath) ? relativePath : null
  }

  private getActiveDocumentForSelected(): vscode.TextDocument | null {
    const document = vscode.window.activeTextEditor?.document
    return document && this.getProjectNotePath(document) === getSelectedPath(this.selectedNote) ? document : null
  }

  private async refreshSelectedSize(uri: vscode.Uri) {
    this.selectedSize = await this.readFileSize(uri)
  }

  private async readFileSize(uri: vscode.Uri): Promise<number> {
    try {
      return (await vscode.workspace.fs.stat(uri)).size
    } catch {
      return 0
    }
  }

  private getSelectedMetaField(key: string): MetaField | undefined {
    if (!("body" in (this.selectedNote ?? {}))) {
      return undefined
    }
    return buildMetaFields(this.project?.config.schema, (this.selectedNote as NoteDocument).frontmatter).find((field) => field.key === key)
  }

  private async enqueueMetaMutation(key: string, selectedPath: string, mutation: (timestamp: string) => { patch: Record<string, unknown>; remove?: string }) {
    const work = async () => {
      const generation = this.activeEditorGeneration
      const activeEditor = vscode.window.activeTextEditor
      const activeDocument = this.getActiveDocumentForSelected()
      if (
        !this.project ||
        !activeEditor ||
        activeEditor.document !== activeDocument ||
        getSelectedPath(this.selectedNote) !== selectedPath ||
        !("body" in (this.selectedNote ?? {})) ||
        !activeDocument ||
        activeDocument.isDirty
      ) {
        this.metaErrorMessage = "Save and activate the note before editing its metadata."
        this.emitChange()
        return
      }

      this.metaSavingKey = key
      this.metaErrorMessage = undefined
      this.suppressMetaMutationChanges = true
      try {
        const currentContent = activeDocument.getText()
        const parsed = parseMarkdown(currentContent)
        const timestamp = nowLocalTimestamp(this.project.clock)
        const change = mutation(timestamp)
        const selectedSummary = (this.selectedNote as NoteDocument).summary
        const nextFrontmatter: Record<string, unknown> = {
          tags: selectedSummary.tags,
          createdAt: selectedSummary.createdAt,
          trashedAt: selectedSummary.trashedAt,
          ...parsed.frontmatter,
          ...change.patch,
          updatedAt: timestamp,
        }
        if (change.remove !== undefined) {
          delete nextFrontmatter[change.remove]
        }

        const nextContent = serializeMarkdown(nextFrontmatter, parsed.body)
        const nextFrontmatterPrefix = getFrontmatterPrefix(nextContent)
        if (nextFrontmatterPrefix === null) {
          throw new Error("Could not serialize the updated note metadata.")
        }
        const currentFrontmatterPrefix = getFrontmatterPrefix(currentContent)
        const applied = await activeEditor.edit(
          (edit) => {
            edit.replace(
              new vscode.Range(activeDocument.positionAt(0), activeDocument.positionAt(currentFrontmatterPrefix?.length ?? 0)),
              nextFrontmatterPrefix
            )
          },
          { undoStopBefore: true, undoStopAfter: true }
        )
        if (!applied) {
          throw new Error("The note changed while its metadata was being updated. Try again.")
        }
        if (!(await activeDocument.save())) {
          throw new Error("Could not save the updated note metadata.")
        }

        const updated = await readNote(this.project, selectedPath)
        const stillSelected =
          generation === this.activeEditorGeneration &&
          getSelectedPath(this.selectedNote) === selectedPath &&
          this.getActiveDocumentForSelected() === activeDocument
        if (stillSelected) {
          this.selectedNote = updated
        }
        await this.reloadProjectData({ keepSelectedDocument: "body" in (this.selectedNote ?? {}) })
        if (
          stillSelected &&
          generation === this.activeEditorGeneration &&
          getSelectedPath(this.selectedNote) === selectedPath &&
          this.getActiveDocumentForSelected() === activeDocument
        ) {
          const size = await this.readFileSize(activeDocument.uri)
          if (
            generation === this.activeEditorGeneration &&
            getSelectedPath(this.selectedNote) === selectedPath &&
            this.getActiveDocumentForSelected() === activeDocument
          ) {
            this.selectedWords = countWords(extractMarkdownBody(activeDocument.getText()))
            this.selectedSize = size
          }
        }
      } catch (error) {
        this.metaErrorMessage = error instanceof Error ? error.message : String(error)
        void vscode.window.showErrorMessage(this.metaErrorMessage)
      } finally {
        this.metaSavingKey = undefined
        this.suppressMetaMutationChanges = false
        this.emitChange()
      }
    }

    await this.enqueueMetaWork(work)
  }

  private async enqueuePermanentDelete(selectedPath: string) {
    const work = async () => {
      const activeDocument = this.getActiveDocumentForSelected()
      if (!this.project || getSelectedPath(this.selectedNote) !== selectedPath || !activeDocument) {
        this.metaErrorMessage = "Activate the note before deleting it permanently."
        this.emitChange()
        return
      }

      this.metaSavingKey = "actions"
      this.metaErrorMessage = undefined
      this.emitChange()
      try {
        await this.saveAndCloseNoteBeforePermanentDelete(selectedPath)
        await deleteNotePermanently(this.project, selectedPath)
        await this.reloadProjectData()
        await this.syncActiveEditor()
      } catch (error) {
        this.metaErrorMessage = error instanceof Error ? error.message : String(error)
        void vscode.window.showErrorMessage(this.metaErrorMessage)
      } finally {
        this.metaSavingKey = undefined
        this.emitChange()
      }
    }

    await this.enqueueMetaWork(work)
  }

  private async saveAndCloseNoteBeforePermanentDelete(notePath: string) {
    if (!this.project) {
      throw new Error("No Lotes project is loaded.")
    }

    const uri = vscode.Uri.file(path.join(this.project.rootPath, ...notePath.split("/")))
    await this.saveAndCloseFileBeforePermanentDelete(uri, notePath)
  }

  private async saveAndCloseFileBeforePermanentDelete(uri: vscode.Uri, displayPath: string) {
    const uriString = uri.toString()
    const document = vscode.workspace.textDocuments.find((entry) => entry.uri.toString() === uriString)
    if (document?.isDirty && !(await document.save())) {
      throw new Error(`Could not save ${displayPath} before deleting it permanently.`)
    }

    const tabs = vscode.window.tabGroups.all.flatMap((group) => group.tabs.filter((tab) => tabContainsUri(tab, uriString)))
    if (tabs.length > 0 && !(await vscode.window.tabGroups.close(tabs, true))) {
      throw new Error(`Could not close ${displayPath} before deleting it permanently.`)
    }

    const isStillVisible = vscode.window.visibleTextEditors.some((editor) => editor.document.uri.toString() === uriString)
    if (isStillVisible || vscode.window.tabGroups.all.some((group) => group.tabs.some((tab) => tabContainsUri(tab, uriString)))) {
      throw new Error(`Could not close ${displayPath} before deleting it permanently.`)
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
    this.watcher = watchProject({ rootPath }, (event) => {
      if (path.basename(event.path) === ".lotes") {
        void this.reloadProjectConfiguration(rootPath)
      } else {
        void this.refresh({ silent: true })
      }
    })
  }

  private async reloadProjectConfiguration(rootPath: string) {
    await this.runSilently(async () => {
      this.project = await loadProject({ rootPath, fs: this.fs })
      await this.reloadProjectData({ keepSelectedDocument: true })
      await this.syncActiveEditor()
    })
  }

  private assertManagedDirectory(directoryPath: string, options: { allowAssetsAncestor?: boolean } = {}) {
    if (!this.project) {
      throw new Error("No Lotes project is loaded.")
    }
    const assetsDir = comparableDirectoryPath(this.project.config.assetsDir)
    const comparablePath = comparableDirectoryPath(directoryPath)
    if (
      comparablePath === assetsDir ||
      comparablePath.startsWith(`${assetsDir}/`) ||
      (options.allowAssetsAncestor === false && assetsDir.startsWith(`${comparablePath}/`))
    ) {
      throw new Error("The assets directory cannot be changed from Library.")
    }
  }

  private emitChange() {
    if (this.suppressMetaMutationChanges) {
      return
    }
    for (const listener of this.listeners) {
      listener()
    }
  }
}

function getPrimaryWorkspaceFolder(): vscode.WorkspaceFolder | undefined {
  return vscode.workspace.workspaceFolders?.[0]
}

function tabContainsUri(tab: vscode.Tab, uri: string): boolean {
  const input = tab.input
  if (input instanceof vscode.TabInputText || input instanceof vscode.TabInputCustom) {
    return input.uri.toString() === uri
  }
  if (input instanceof vscode.TabInputTextDiff) {
    return input.original.toString() === uri || input.modified.toString() === uri
  }
  return false
}

function getSelectedPath(note: NoteDocument | NoteSummary | null): string | null {
  if (!note) {
    return null
  }

  return "summary" in note ? note.summary.path : note.path
}

function buildDirectories(directoryPaths: string[], notes: NoteSummary[]): LibraryNode[] {
  interface MutableDirectoryNode extends Omit<LibraryNode, "children"> {
    children: MutableDirectoryNode[]
  }

  const roots: MutableDirectoryNode[] = []
  const byPath = new Map<string, MutableDirectoryNode>()

  const ensurePath = (directoryPath: string, increment: boolean) => {
    const parts = directoryPath.split("/").filter(Boolean)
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
      if (increment) {
        node.count += 1
      }
      currentLevel = node.children
    }
  }

  for (const directoryPath of directoryPaths) {
    ensurePath(directoryPath, false)
  }
  for (const note of notes.filter((entry) => entry.trashedAt === null)) {
    if (note.folder) {
      ensurePath(note.folder, true)
    }
  }

  return sortDirectories(roots)
}

async function scanManagedDirectories(project: LotesProject): Promise<string[]> {
  const directories: string[] = []
  const assetsDir = comparableDirectoryPath(project.config.assetsDir)

  const scan = async (relativePath: string): Promise<void> => {
    const absolutePath = relativePath ? path.join(project.rootPath, ...relativePath.split("/")) : project.rootPath
    for (const entry of await project.fs.readDir(absolutePath)) {
      if (entry.type !== "directory" || entry.name.startsWith(".")) {
        continue
      }
      const childPath = relativePath ? `${relativePath}/${entry.name}` : entry.name
      const comparableChildPath = comparableDirectoryPath(childPath)
      if (comparableChildPath === assetsDir || comparableChildPath.startsWith(`${assetsDir}/`)) {
        continue
      }
      directories.push(childPath)
      await scan(childPath)
    }
  }

  await scan("")
  return directories
}

function normalizeDirectoryPath(directoryPath: string): string {
  return directoryPath.replaceAll("\\", "/").replace(/^\/+|\/+$/g, "")
}

function comparableDirectoryPath(directoryPath: string): string {
  const normalized = normalizeDirectoryPath(directoryPath)
  return isCaseInsensitivePlatform() ? normalized.toLowerCase() : normalized
}

function isCaseInsensitivePlatform(): boolean {
  return process.platform === "darwin" || process.platform === "win32"
}

async function applyFileRename(source: vscode.Uri, target: vscode.Uri, kind: "directory" | "note"): Promise<void> {
  const edit = new vscode.WorkspaceEdit()
  edit.renameFile(source, target, { overwrite: false })
  if (!(await vscode.workspace.applyEdit(edit))) {
    throw new Error(`VS Code could not rename the ${kind}.`)
  }
}

function validateNoteTitle(title: string): string {
  const segment = title.trim().replace(/\.md$/i, "")
  if (!segment || segment === "." || segment === ".." || segment.startsWith(".")) {
    throw new Error("Enter a visible note title.")
  }
  if (/[\u0000-\u001f\u007f<>:"/\\|?*]/.test(segment) || /[. ]$/.test(segment)) {
    throw new Error("The note title contains unsupported characters.")
  }
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i.test(segment)) {
    throw new Error("That note title is reserved by the operating system.")
  }
  return segment
}

function validateDirectoryName(name: string): string {
  const segment = name.trim()
  if (!segment || segment === "." || segment === ".." || segment.startsWith(".")) {
    throw new Error("Enter a visible directory name.")
  }
  if (/[\u0000-\u001f\u007f<>:"/\\|?*]/.test(segment) || /[. ]$/.test(segment)) {
    throw new Error("The directory name contains unsupported characters.")
  }
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i.test(segment)) {
    throw new Error("That directory name is reserved by the operating system.")
  }
  return segment
}

function validateAssetName(name: string): string {
  const segment = name.trim()
  if (!segment || segment === "." || segment === ".." || segment.startsWith(".")) {
    throw new Error("Enter a visible asset filename.")
  }
  if (/[\u0000-\u001f\u007f<>:"/\\|?*]/.test(segment) || /[. ]$/.test(segment)) {
    throw new Error("The asset filename contains unsupported characters.")
  }
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i.test(segment)) {
    throw new Error("That asset filename is reserved by the operating system.")
  }
  return segment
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

  return [...counts.entries()]
    .map(([tag, count]) => ({ key: tag, name: tag, count, children: null }))
    .sort((left, right) => right.count - left.count || left.key.localeCompare(right.key))
}

function buildMetaFields(schemaValue: unknown, frontmatter: Record<string, unknown>): MetaField[] {
  const schema = isRecord(schemaValue) ? schemaValue : null
  const properties = schema && isRecord(schema.properties) ? schema.properties : {}
  const required = new Set(Array.isArray(schema?.required) ? schema.required.filter((key): key is string => typeof key === "string") : [])
  const fields: MetaField[] = []

  for (const [key, definitionValue] of Object.entries(properties)) {
    if (isNoteSystemMetaField(key) || !isRecord(definitionValue)) {
      continue
    }
    const field = fieldFromSchema(key, definitionValue, required.has(key), frontmatter)
    if (field) {
      fields.push(field)
    }
  }

  const externalFields = Object.entries(frontmatter)
    .filter(([key]) => !isNoteSystemMetaField(key) && !Object.hasOwn(properties, key))
    .sort(([left], [right]) => left.localeCompare(right))

  for (const [key, value] of externalFields) {
    fields.push({
      key,
      label: key,
      kind: inferFieldKind(value),
      source: "external",
      value,
      required: false,
    })
  }

  return fields
}

function fieldFromSchema(key: string, definition: Record<string, unknown>, required: boolean, frontmatter: Record<string, unknown>): MetaField | null {
  const enumValues = Array.isArray(definition.enum)
    ? definition.enum.filter((value): value is string | number => typeof value === "string" || (typeof value === "number" && Number.isFinite(value)))
    : undefined
  let kind: MetaField["kind"] | null = enumValues?.length ? "enum" : null
  if (!kind && definition.type === "string") {
    kind = "string"
  } else if (!kind && (definition.type === "number" || definition.type === "integer")) {
    kind = "number"
  } else if (!kind && definition.type === "boolean") {
    kind = "boolean"
  } else if (!kind && definition.type === "array" && isRecord(definition.items) && definition.items.type === "string") {
    kind = "string-array"
  }
  if (!kind) {
    return null
  }

  return {
    key,
    label: typeof definition.title === "string" && definition.title.trim() ? definition.title : key,
    kind,
    source: "schema",
    ...(Object.hasOwn(frontmatter, key) ? { value: frontmatter[key] } : {}),
    required,
    ...(typeof definition.description === "string" ? { description: definition.description } : {}),
    ...(enumValues?.length ? { enumValues } : {}),
    ...(typeof definition.minimum === "number" ? { minimum: definition.minimum } : {}),
    ...(typeof definition.maximum === "number" ? { maximum: definition.maximum } : {}),
    ...(definition.type === "integer" ? { integer: true } : {}),
    ...(typeof definition.minLength === "number" ? { minLength: definition.minLength } : {}),
    ...(typeof definition.maxLength === "number" ? { maxLength: definition.maxLength } : {}),
    ...(typeof definition.pattern === "string" ? { pattern: definition.pattern } : {}),
  }
}

function inferFieldKind(value: unknown): MetaField["kind"] {
  if (typeof value === "string") {
    return "string"
  }
  if (typeof value === "number") {
    return "number"
  }
  if (typeof value === "boolean") {
    return "boolean"
  }
  if (Array.isArray(value) && value.every((item) => typeof item === "string")) {
    return "string-array"
  }
  return "json"
}

function validateMetaField(field: MetaField, value: unknown): string | null {
  if (field.required && (value === null || value === undefined || value === "" || (Array.isArray(value) && value.length === 0))) {
    return `${field.label} is required.`
  }
  if (field.kind === "enum" && !field.enumValues?.some((candidate) => Object.is(candidate, value))) {
    return `${field.label} must be one of the configured values.`
  }
  if (field.kind === "string") {
    if (typeof value !== "string") {
      return `${field.label} must be text.`
    }
    if (field.minLength !== undefined && value.length < field.minLength) {
      return `${field.label} must contain at least ${field.minLength} characters.`
    }
    if (field.maxLength !== undefined && value.length > field.maxLength) {
      return `${field.label} must contain at most ${field.maxLength} characters.`
    }
    if (field.pattern) {
      try {
        if (!new RegExp(field.pattern).test(value)) {
          return `${field.label} does not match the required format.`
        }
      } catch {
        return `${field.label} has an invalid schema pattern.`
      }
    }
  }
  if (field.kind === "number") {
    if (typeof value !== "number" || !Number.isFinite(value)) {
      return `${field.label} must be a number.`
    }
    if (field.minimum !== undefined && value < field.minimum) {
      return `${field.label} must be at least ${field.minimum}.`
    }
    if (field.maximum !== undefined && value > field.maximum) {
      return `${field.label} must be at most ${field.maximum}.`
    }
    if (field.integer && !Number.isInteger(value)) {
      return `${field.label} must be a whole number.`
    }
  }
  if (field.kind === "boolean" && typeof value !== "boolean") {
    return `${field.label} must be true or false.`
  }
  if (field.kind === "string-array" && (!Array.isArray(value) || !value.every((item) => typeof item === "string"))) {
    return `${field.label} must be a list of text values.`
  }
  return null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function extractMarkdownBody(content: string): string {
  const frontmatter = getFrontmatterPrefix(content)
  return frontmatter === null ? content : content.slice(frontmatter.length)
}

function getFrontmatterPrefix(content: string): string | null {
  return /^---[^\S\r\n]*\r?\n[\s\S]*?\r?\n(?:---|\.\.\.)[^\S\r\n]*(?:\r?\n|$)/.exec(content)?.[0] ?? null
}

function countWords(content: string): number {
  const segmenter = new Intl.Segmenter(undefined, { granularity: "word" })
  let words = 0
  for (const segment of segmenter.segment(content)) {
    if (segment.isWordLike) {
      words += 1
    }
  }
  return words
}

function filterNotes(notes: NoteSummary[], filter: LibraryFilter): NoteSummary[] {
  let tempNotes: NoteSummary[]
  switch (filter.type) {
    case "all":
      tempNotes = notes.filter((note) => note.trashedAt === null)
      break
    case "trash":
      tempNotes = notes.filter((note) => note.trashedAt !== null)
      break
    case "assets":
      tempNotes = []
      break
    case "directory":
      tempNotes = notes.filter(
        (note) => note.trashedAt === null && (note.folder === filter.folder || note.folder.startsWith(`${filter.folder}/`))
      )
      break
    case "tag":
      tempNotes = notes.filter((note) => note.trashedAt === null && note.tags.includes(filter.tag))
      break
  }
  const query = (filter.query ?? "").trim().toLocaleLowerCase()
  return tempNotes.filter((note) => [note.title, note.excerpt, note.folder, ...note.tags].some((value) => value.toLocaleLowerCase().includes(query)))
}

function sortNotes(notes: NoteSummary[], sort: LibrarySort): NoteSummary[] {
  return [...notes].sort((left, right) => {
    let comparison: number
    switch (sort) {
      case "createAtAsc":
        comparison = compareTimestamps(left.createdAt, right.createdAt, "asc")
        break
      case "createAtDesc":
        comparison = compareTimestamps(left.createdAt, right.createdAt, "desc")
        break
      case "updateAtAsc":
        comparison = compareTimestamps(left.updatedAt, right.updatedAt, "asc")
        break
      case "updateAtDesc":
        comparison = compareTimestamps(left.updatedAt, right.updatedAt, "desc")
        break
      case "titleAsc":
        comparison = left.title.localeCompare(right.title)
        break
      case "titleDesc":
        comparison = right.title.localeCompare(left.title)
        break
    }
    return comparison || left.path.localeCompare(right.path)
  })
}

function filterAssets(assets: AssetSummary[], filter: LibraryFilter): AssetSummary[] {
  if (filter.type !== "assets") {
    return assets
  }
  const query = (filter.query ?? "").trim().toLocaleLowerCase()
  if (!query) {
    return assets
  }
  return assets.filter((asset) => asset.name.toLocaleLowerCase().includes(query) || asset.path.toLocaleLowerCase().includes(query))
}

function buildNotePath(title: string, folder?: string): string {
  const filename = `${title}.md`
  return folder ? `${folder}/${filename}` : filename
}
