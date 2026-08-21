/**
 * Stable error codes exposed by core use cases.
 */
export type LotesErrorCode =
  /** Project config file was not found. */
  | "CONFIG_NOT_FOUND"
  /** Project config exists but cannot be parsed or validated. */
  | "CONFIG_INVALID"
  /** A provided path is empty, unsafe, or not valid for the requested operation. */
  | "PATH_INVALID"
  /** Requested note file does not exist. */
  | "NOTE_NOT_FOUND"
  /** Note creation would overwrite an existing file without permission. */
  | "NOTE_ALREADY_EXISTS"
  /** A caller attempted to directly update or remove Lotes-managed note metadata. */
  | "NOTE_META_READONLY"
  /** Permanent deletion was requested for a note that is not in Trash. */
  | "NOTE_NOT_TRASHED";

/**
 * Domain error thrown by Lotes core use cases.
 */
export class LotesError extends Error {
  /** Machine-readable error code for host-level handling. */
  readonly code: LotesErrorCode;

  /**
   * Creates a domain error with a stable code and human-readable message.
   */
  constructor(code: LotesErrorCode, message: string) {
    super(message);
    this.name = "LotesError";
    this.code = code;
  }
}
