import fs from "node:fs/promises";
import path from "node:path";
import type { FileEntry, FileSystemPort } from "@lotes/core";
import { atomicWriteFile } from "./atomic-write.js";
import { isNotFoundError, mapNodeError } from "./errors.js";
import type { NodeFileSystemOptions } from "./types.js";

export function createNodeFileSystem(options: NodeFileSystemOptions = {}): FileSystemPort {
  const encoding = options.encoding ?? "utf8";
  const atomicWrites = options.atomicWrites ?? true;

  return {
    async readFile(filePath) {
      try {
        return await fs.readFile(filePath, { encoding });
      } catch (error) {
        throw mapNodeError(error, "Read file", filePath);
      }
    },

    async writeFile(filePath, content) {
      try {
        await fs.mkdir(path.dirname(filePath), { recursive: true });
        if (atomicWrites) {
          await atomicWriteFile(filePath, content, { encoding });
          return;
        }
        await fs.writeFile(filePath, content, { encoding });
      } catch (error) {
        throw mapNodeError(error, "Write file", filePath);
      }
    },

    async exists(targetPath) {
      try {
        await fs.access(targetPath);
        return true;
      } catch (error) {
        if (isNotFoundError(error)) {
          return false;
        }
        throw mapNodeError(error, "Check path existence", targetPath);
      }
    },

    async readDir(directoryPath) {
      try {
        const entries = await fs.readdir(directoryPath, { withFileTypes: true });
        const result: FileEntry[] = [];

        for (const entry of entries) {
          if (!entry.isFile() && !entry.isDirectory()) {
            continue;
          }

          const entryPath = path.join(directoryPath, entry.name);
          const stat = await fs.stat(entryPath).catch((error: unknown) => {
            if (isNotFoundError(error)) {
              return null;
            }
            throw error;
          });
          if (stat === null) {
            continue;
          }

          const fileEntry: FileEntry = {
            name: entry.name,
            type: entry.isDirectory() ? "directory" : "file",
            mtimeMs: stat.mtimeMs,
          };

          if (entry.isFile()) {
            fileEntry.size = stat.size;
          }

          result.push(fileEntry);
        }

        return result.sort((left, right) => left.name.localeCompare(right.name));
      } catch (error) {
        throw mapNodeError(error, "Read directory", directoryPath);
      }
    },

    async mkdir(directoryPath) {
      try {
        await fs.mkdir(directoryPath, { recursive: true });
      } catch (error) {
        throw mapNodeError(error, "Create directory", directoryPath);
      }
    },

    async removeFile(filePath) {
      try {
        await fs.rm(filePath, { force: true });
      } catch (error) {
        throw mapNodeError(error, "Remove file", filePath);
      }
    },
  };
}
