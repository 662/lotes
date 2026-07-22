import fs from "node:fs/promises";
import path from "node:path";
import { isNotFoundError, mapNodeError } from "./errors.js";
import type { DetectProjectRootInput } from "./types.js";

export async function detectProjectRoot(input: DetectProjectRootInput): Promise<string | null> {
  const marker = input.marker ?? ".lotes";
  let current = path.resolve(input.startPath);

  try {
    const stat = await fs.stat(current);
    if (stat.isFile()) {
      current = path.dirname(current);
    }
  } catch (error) {
    if (!isNotFoundError(error)) {
      throw mapNodeError(error, "Detect project root", input.startPath);
    }
  }

  while (true) {
    const markerPath = path.join(current, marker);
    try {
      await fs.access(markerPath);
      return current;
    } catch (error) {
      if (!isNotFoundError(error)) {
        throw mapNodeError(error, "Detect project root", markerPath);
      }
    }

    const parent = path.dirname(current);
    if (parent === current) {
      return null;
    }
    current = parent;
  }
}
