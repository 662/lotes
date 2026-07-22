import type { FileSystemPort } from "@lotes/core";

export interface NodeFileSystemOptions {
  /** Text encoding used by the adapter. Defaults to utf8. */
  encoding?: BufferEncoding;

  /** Replace files through a same-directory temporary file and rename. Defaults to true. */
  atomicWrites?: boolean;
}

export type NodeFileSystem = FileSystemPort;

export interface AtomicWriteOptions {
  encoding?: BufferEncoding;
  fsync?: boolean;
}

export type AssetNamingStrategy = "preserve" | "dedupe" | "hash";

export type ImportAssetInput =
  | {
      kind: "file";
      sourcePath: string;
      targetDir: string;
      preferredName?: string;
    }
  | {
      kind: "bytes";
      bytes: Uint8Array;
      targetDir: string;
      preferredName: string;
    };

export interface ImportAssetOptions {
  naming?: AssetNamingStrategy;
}

export interface ImportedAsset {
  path: string;
  filename: string;
  size: number;
  mediaType: string | null;
}

export interface DetectProjectRootInput {
  startPath: string;
  marker?: string;
}

export interface WatchProjectInput {
  rootPath: string;
  ignored?: string[];
  debounceMs?: number;
}

export type ProjectWatchEventType = "created" | "changed" | "deleted";
export type ProjectWatchEntryKind = "file" | "directory" | "unknown";

export interface ProjectWatchEvent {
  type: ProjectWatchEventType;
  path: string;
  kind: ProjectWatchEntryKind;
}

export type ProjectWatchCallback = (event: ProjectWatchEvent) => void;

export interface ProjectWatcher {
  close(): Promise<void>;
}
