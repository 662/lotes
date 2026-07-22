import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { mapNodeError } from "./errors.js";
import type { ProjectWatchCallback, ProjectWatchEntryKind, ProjectWatchEvent, ProjectWatcher, WatchProjectInput } from "./types.js";

const defaultIgnored = new Set(["node_modules", ".DS_Store"]);

export function watchProject(input: WatchProjectInput, onEvent: ProjectWatchCallback): ProjectWatcher {
  const rootPath = path.resolve(input.rootPath);
  const ignored = new Set([...(input.ignored ?? []), ...defaultIgnored]);
  const debounceMs = input.debounceMs ?? 50;
  const timers = new Map<string, NodeJS.Timeout>();
  const watchers = new Map<string, fs.FSWatcher>();

  try {
    watchDirectory(rootPath, rootPath, ignored, debounceMs, timers, watchers, onEvent);
    watchExistingDirectories(rootPath, rootPath, ignored, debounceMs, timers, watchers, onEvent);
  } catch (error) {
    throw mapNodeError(error, "Watch project", rootPath);
  }

  return {
    async close() {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
      for (const watcher of watchers.values()) {
        watcher.close();
      }
      watchers.clear();
    },
  };
}

function watchExistingDirectories(
  directory: string,
  rootPath: string,
  ignored: Set<string>,
  debounceMs: number,
  timers: Map<string, NodeJS.Timeout>,
  watchers: Map<string, fs.FSWatcher>,
  onEvent: ProjectWatchCallback,
): void {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name);
    const relative = path.relative(rootPath, entryPath);
    if (!entry.isDirectory() || isIgnored(relative, ignored)) {
      continue;
    }

    watchDirectory(entryPath, rootPath, ignored, debounceMs, timers, watchers, onEvent);
    watchExistingDirectories(entryPath, rootPath, ignored, debounceMs, timers, watchers, onEvent);
  }
}

function watchDirectory(
  directory: string,
  rootPath: string,
  ignored: Set<string>,
  debounceMs: number,
  timers: Map<string, NodeJS.Timeout>,
  watchers: Map<string, fs.FSWatcher>,
  onEvent: ProjectWatchCallback,
): void {
  if (watchers.has(directory)) {
    return;
  }

  const watcher = fs.watch(directory, (eventType, filename) => {
    if (filename === null) {
      return;
    }

    const eventPath = path.join(directory, filename.toString());
    const relative = path.relative(rootPath, eventPath);
    if (isIgnored(relative, ignored)) {
      return;
    }

    const previous = timers.get(eventPath);
    if (previous !== undefined) {
      clearTimeout(previous);
    }

    timers.set(
      eventPath,
      setTimeout(() => {
        timers.delete(eventPath);
        void emitEvent(eventPath, eventType === "rename" ? "created" : "changed", onEvent, (newDirectory) => {
          watchDirectory(newDirectory, rootPath, ignored, debounceMs, timers, watchers, onEvent);
          watchExistingDirectories(newDirectory, rootPath, ignored, debounceMs, timers, watchers, onEvent);
        });
      }, debounceMs),
    );
  });

  watcher.on("error", () => undefined);
  watchers.set(directory, watcher);
}

async function emitEvent(
  filePath: string,
  fallbackType: ProjectWatchEvent["type"],
  onEvent: ProjectWatchCallback,
  onDirectoryCreated: (directory: string) => void,
): Promise<void> {
  const kind = await detectKind(filePath);
  if (kind === "directory" && fallbackType === "created") {
    onDirectoryCreated(filePath);
  }

  onEvent({
    type: kind === "unknown" && fallbackType === "created" ? "deleted" : fallbackType,
    path: filePath,
    kind,
  });
}

async function detectKind(filePath: string): Promise<ProjectWatchEntryKind> {
  try {
    const stat = await fsp.stat(filePath);
    if (stat.isFile()) {
      return "file";
    }
    if (stat.isDirectory()) {
      return "directory";
    }
    return "unknown";
  } catch {
    return "unknown";
  }
}

function isIgnored(relativePath: string, ignored: Set<string>): boolean {
  return relativePath
    .split(/[\\/]/)
    .some((segment) => ignored.has(segment) || segment.endsWith(".lotes-tmp") || segment.includes(".lotes-tmp-"));
}
