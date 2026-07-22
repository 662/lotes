import { randomUUID } from "node:crypto";
import { closeSync, openSync } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { mapNodeError } from "./errors.js";
import type { AtomicWriteOptions } from "./types.js";

export async function atomicWriteFile(filePath: string, content: string | Uint8Array, options: AtomicWriteOptions = {}): Promise<void> {
  const fsync = options.fsync ?? true;
  const directory = path.dirname(filePath);
  const temporaryPath = path.join(directory, `.${path.basename(filePath)}.lotes-tmp-${process.pid}-${randomUUID()}`);

  try {
    await fs.mkdir(directory, { recursive: true });
    await fs.writeFile(temporaryPath, content, typeof content === "string" ? { encoding: options.encoding ?? "utf8" } : undefined);

    if (fsync) {
      await fsyncFile(temporaryPath);
    }

    await fs.rename(temporaryPath, filePath);

    if (fsync) {
      await fsyncDirectory(directory);
    }
  } catch (error) {
    await fs.rm(temporaryPath, { force: true }).catch(() => undefined);
    throw mapNodeError(error, "Atomic write", filePath);
  }
}

async function fsyncFile(filePath: string): Promise<void> {
  const handle = await fs.open(filePath, "r");
  try {
    await handle.sync();
  } finally {
    await handle.close();
  }
}

async function fsyncDirectory(directory: string): Promise<void> {
  try {
    const fd = openSync(directory, "r");
    try {
      // fsync on directories is best-effort because platform support differs.
      await new Promise<void>((resolve, reject) => {
        import("node:fs").then(({ fsync }) => fsync(fd, (error) => (error ? reject(error) : resolve()))).catch(reject);
      });
    } finally {
      closeSync(fd);
    }
  } catch {
    return;
  }
}
