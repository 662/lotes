/**
 * Directory entry returned by a host filesystem adapter.
 */
export interface FileEntry {
  /** Entry name relative to the directory being read. */
  name: string;

  /** Whether the entry is a regular file or a directory. */
  type: "file" | "directory";

  /** Optional file size in bytes for regular files. */
  size?: number;

  /** Optional file modification time in milliseconds since the Unix epoch. */
  mtimeMs?: number;
}

/**
 * Filesystem operations required by core without depending on Node, browser, or VS Code APIs.
 */
export interface FileSystemPort {
  /** Reads a UTF-8 text file at a host path. */
  readFile(path: string): Promise<string>;

  /** Writes a UTF-8 text file at a host path, replacing existing content. */
  writeFile(path: string, content: string): Promise<void>;

  /** Checks whether a file or directory exists at a host path. */
  exists(path: string): Promise<boolean>;

  /** Reads direct children of a directory at a host path. */
  readDir(path: string): Promise<FileEntry[]>;

  /** Creates a directory at a host path, including parents when needed. */
  mkdir(path: string): Promise<void>;

  /** Removes a file at a host path. */
  removeFile(path: string): Promise<void>;
}
