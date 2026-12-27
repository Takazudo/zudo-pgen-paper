import { PaperError } from "./errors.js";

/** Fresh collection-compatible stream. Zero is a valid initial state. */
export function createRandom(seed: number): () => number {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new PaperError("INVALID_INPUT", "Expected an unsigned 32-bit seed");
  }
  let state = seed;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

/** DrawingApi preserves Paper's historical zero-seed default. */
export function createPaperRandom(seed: number): () => number {
  return createRandom(seed === 0 ? 31 : seed);
}
