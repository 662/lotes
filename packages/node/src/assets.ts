import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { atomicWriteFile } from "./atomic-write.js";
import { mapNodeError, NodeLotesError } from "./errors.js";
import type { ImportedAsset, ImportAssetInput, ImportAssetOptions } from "./types.js";

export async function importAsset(input: ImportAssetInput, options: ImportAssetOptions = {}): Promise<ImportedAsset> {
  const naming = options.naming ?? "dedupe";

  try {
    const bytes = input.kind === "file" ? await fs.readFile(input.sourcePath) : Buffer.from(input.bytes);
    const preferredName = sanitizeFilename(input.kind === "file" ? input.preferredName ?? path.basename(input.sourcePath) : input.preferredName);
    const filename = await chooseFilename(input.targetDir, preferredName, bytes, naming);
    const targetPath = path.join(input.targetDir, filename);

    if (naming === "preserve" && (await exists(targetPath))) {
      throw new NodeLotesError("NODE_ALREADY_EXISTS", `Import asset failed because the target already exists: ${targetPath}`);
    }

    await atomicWriteFile(targetPath, bytes);

    return {
      path: targetPath,
      filename,
      size: bytes.byteLength,
      mediaType: inferMediaType(filename),
    };
  } catch (error) {
    throw mapNodeError(error, "Import asset", input.targetDir);
  }
}

function sanitizeFilename(filename: string): string {
  const normalized = filename.trim().replaceAll(/[\\/:*?"<>|\u0000-\u001f]/g, "-");
  const withoutPath = path.basename(normalized);
  return withoutPath === "" || withoutPath === "." || withoutPath === ".." ? "asset" : withoutPath;
}

async function chooseFilename(targetDir: string, preferredName: string, bytes: Uint8Array, naming: "preserve" | "dedupe" | "hash"): Promise<string> {
  if (naming === "hash") {
    const extension = path.extname(preferredName);
    const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 16);
    return `${hash}${extension}`;
  }

  if (naming === "preserve") {
    return preferredName;
  }

  const extension = path.extname(preferredName);
  const stem = extension === "" ? preferredName : preferredName.slice(0, -extension.length);
  let candidate = preferredName;
  let counter = 1;

  while (await exists(path.join(targetDir, candidate))) {
    candidate = `${stem}-${counter}${extension}`;
    counter += 1;
  }

  return candidate;
}

async function exists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

function inferMediaType(filename: string): string | null {
  switch (path.extname(filename).toLowerCase()) {
    case ".avif":
      return "image/avif";
    case ".gif":
      return "image/gif";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".png":
      return "image/png";
    case ".svg":
      return "image/svg+xml";
    case ".webp":
      return "image/webp";
    case ".pdf":
      return "application/pdf";
    case ".txt":
      return "text/plain";
    case ".md":
      return "text/markdown";
    default:
      return null;
  }
}
