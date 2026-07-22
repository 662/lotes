import path from "node:path";

export function normalizeHostPath(input: string): string {
  return path.normalize(input);
}

export function toPortablePath(input: string): string {
  return input.split(path.sep).join("/");
}

export function fromPortablePath(input: string): string {
  return input.split("/").join(path.sep);
}

export function isSamePath(left: string, right: string): boolean {
  const normalizedLeft = normalizeForComparison(left);
  const normalizedRight = normalizeForComparison(right);
  return normalizedLeft === normalizedRight;
}

function normalizeForComparison(input: string): string {
  const resolved = path.resolve(input);
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}
