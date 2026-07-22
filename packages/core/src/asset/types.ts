/**
 * Lightweight description of a file stored under the project assets directory.
 */
export interface AssetSummary {
  /** Project-relative asset file path. */
  path: string;

  /** File name portion of the asset path. */
  name: string;

  /** Project-relative parent folder for the asset. */
  folder: string;

  /** Optional file size hint supplied by the filesystem adapter. */
  size?: number;

  /** Optional file modification time hint supplied by the filesystem adapter. */
  mtimeMs?: number;
}
