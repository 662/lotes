import type { FileEntry } from "../ports/file-system.js";
import { basename, dirname, joinProjectPath, joinRelativePath } from "../path.js";
import type { LotesProject } from "../project/types.js";
import type { AssetSummary } from "./types.js";

/**
 * Lists all files under the configured assets directory as asset summaries.
 */
export async function listAssets(project: LotesProject): Promise<AssetSummary[]> {
  const assetsRoot = project.config.assetsDir;
  const absoluteRoot = joinProjectPath(project.rootPath, assetsRoot);

  if (!(await project.fs.exists(absoluteRoot))) {
    return [];
  }

  const assets: AssetSummary[] = [];
  await scanAssetDirectory(project, assetsRoot, assets);
  return assets.sort((a, b) => a.path.localeCompare(b.path));
}

/**
 * Recursively scans an assets directory and appends file assets to the result list.
 */
async function scanAssetDirectory(project: LotesProject, directory: string, assets: AssetSummary[]): Promise<void> {
  const entries = await project.fs.readDir(joinProjectPath(project.rootPath, directory));

  for (const entry of entries) {
    const path = joinRelativePath(directory, entry.name);
    if (entry.type === "directory") {
      await scanAssetDirectory(project, path, assets);
      continue;
    }

    assets.push(toAssetSummary(path, entry));
  }
}

/**
 * Converts a filesystem file entry into an asset summary.
 */
function toAssetSummary(path: string, entry: FileEntry): AssetSummary {
  return {
    path,
    name: basename(path),
    folder: dirname(path),
    ...(entry.size === undefined ? {} : { size: entry.size }),
    ...(entry.mtimeMs === undefined ? {} : { mtimeMs: entry.mtimeMs }),
  };
}
