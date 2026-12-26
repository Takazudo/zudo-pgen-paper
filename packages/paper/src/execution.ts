import type { PaperFailure } from "./errors.js";
import type { Drawing, DrawingInput, DrawingLimits } from "./types.js";

/** Host-selected bounds. Never accept overrides from guest code. */
export interface ExecutionLimits extends DrawingLimits {
  readonly maxSourceBytes: number;
  readonly maxInputBytes: number;
  readonly maxOutputBytes: number;
  readonly maxMemoryBytes: number;
  readonly timeoutMs: number;
}

/** Ephemeral worker messages. Persist only validated Drawing data. */
export interface GuestRequest<Input extends DrawingInput = DrawingInput> {
  readonly id: string;
  readonly source: string;
  readonly input: Input;
  readonly limits: ExecutionLimits;
}

export type GuestResponse =
  | { readonly id: string; readonly ok: true; readonly drawing: Drawing }
  | { readonly id: string; readonly ok: false; readonly error: PaperFailure };
