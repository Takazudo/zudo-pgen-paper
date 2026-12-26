export type PaperErrorCode =
  | "UNSUPPORTED_VERSION"
  | "INVALID_INPUT"
  | "INVALID_COMMAND"
  | "LIMIT_EXCEEDED"
  | "EXECUTION_FAILED"
  | "TIMEOUT"
  | "CANCELLED";

/** Send only this plain data across worker boundaries. */
export interface PaperFailure {
  readonly code: PaperErrorCode;
  readonly message: string;
}

export class PaperError extends Error implements PaperFailure {
  readonly code: PaperErrorCode;

  constructor(code: PaperErrorCode, message: string) {
    super(message);
    this.name = "PaperError";
    this.code = code;
  }

  toJSON(): PaperFailure {
    return { code: this.code, message: this.message };
  }
}
