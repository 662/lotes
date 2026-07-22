export type NodeLotesErrorCode =
  | "NODE_FILE_NOT_FOUND"
  | "NODE_PERMISSION_DENIED"
  | "NODE_NOT_DIRECTORY"
  | "NODE_IS_DIRECTORY"
  | "NODE_ALREADY_EXISTS"
  | "NODE_IO_ERROR";

export class NodeLotesError extends Error {
  readonly code: NodeLotesErrorCode;
  override readonly cause?: unknown;

  constructor(code: NodeLotesErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "NodeLotesError";
    this.code = code;
    this.cause = options?.cause;
  }
}

export function mapNodeError(error: unknown, operation: string, path?: string): NodeLotesError {
  if (error instanceof NodeLotesError) {
    return error;
  }

  const code = getNodeErrorCode(error);
  const target = path === undefined ? "" : `: ${path}`;

  switch (code) {
    case "ENOENT":
      return new NodeLotesError("NODE_FILE_NOT_FOUND", `${operation} failed because the path was not found${target}`, {
        cause: error,
      });
    case "EACCES":
    case "EPERM":
      return new NodeLotesError("NODE_PERMISSION_DENIED", `${operation} failed because permission was denied${target}`, {
        cause: error,
      });
    case "ENOTDIR":
      return new NodeLotesError("NODE_NOT_DIRECTORY", `${operation} failed because a parent is not a directory${target}`, {
        cause: error,
      });
    case "EISDIR":
      return new NodeLotesError("NODE_IS_DIRECTORY", `${operation} failed because the path is a directory${target}`, {
        cause: error,
      });
    case "EEXIST":
      return new NodeLotesError("NODE_ALREADY_EXISTS", `${operation} failed because the path already exists${target}`, {
        cause: error,
      });
    default:
      return new NodeLotesError("NODE_IO_ERROR", `${operation} failed${target}`, { cause: error });
  }
}

export function isNotFoundError(error: unknown): boolean {
  return getNodeErrorCode(error) === "ENOENT";
}

function getNodeErrorCode(error: unknown): string | undefined {
  return typeof error === "object" && error !== null && "code" in error
    ? String((error as { code?: unknown }).code)
    : undefined;
}
