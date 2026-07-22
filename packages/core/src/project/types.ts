import type { ClockPort } from "../ports/clock.js";
import type { FileSystemPort } from "../ports/file-system.js";
import type { NoteIndexEntry } from "../note/types.js";

/**
 * Project-level Lotes configuration stored in the `.lotes` file.
 */
export interface LotesConfig {
  /** Project-relative directory used to store non-note resource files. */
  assetsDir: string;

  /** Optional user-defined metadata schema for custom frontmatter fields. */
  schema?: unknown;
}

/**
 * Runtime project context used by core use cases after a project is loaded.
 */
export interface LotesProject {
  /** Host path to the project root directory. */
  readonly rootPath: string;

  /** Validated project configuration. */
  readonly config: LotesConfig;

  /** Filesystem adapter injected by the host runtime. */
  readonly fs: FileSystemPort;

  /** Clock adapter used for deterministic timestamp generation. */
  readonly clock: ClockPort;

  /** Internal indexes owned by core and hidden from app-level data models. */
  readonly indexes: {
    /** Lazily built in-memory note index keyed by project-relative note path. */
    notes: Map<string, NoteIndexEntry> | null;
  };
}

/**
 * Input required to load an existing Lotes project.
 */
export interface LoadProjectInput {
  /** Host path to the project root directory. */
  rootPath: string;

  /** Filesystem adapter used by core to read and write project files. */
  fs: FileSystemPort;

  /** Optional clock adapter; defaults to the system clock when omitted. */
  clock?: ClockPort;
}

/**
 * Input required to initialize a new Lotes project.
 */
export interface InitProjectInput extends LoadProjectInput {
  /** Optional config overrides written into the new `.lotes` file. */
  config?: Partial<LotesConfig>;

  /** Whether to replace an existing `.lotes` file if one already exists. */
  overwrite?: boolean;
}
