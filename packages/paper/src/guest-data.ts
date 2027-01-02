import { PaperError } from "./errors.js";
import type { ExecutionLimits, GuestRequest } from "./execution.js";
import type { Box, Color, DrawingInput, PathPoint } from "./types.js";

export const GUEST_LIMITS: ExecutionLimits = Object.freeze({
  maxSourceBytes: 12_000,
  maxInputBytes: 131_072,
  maxOutputBytes: 300_000,
  maxMemoryBytes: 6 * 1024 * 1024,
  timeoutMs: 200,
  maxCommands: 192,
  maxVertices: 4_000,
});

export interface GuestInput extends DrawingInput {
  readonly box?: Box;
  readonly points?: readonly PathPoint[];
  readonly closed?: boolean;
  readonly targets?: readonly Box[];
  readonly count?: number;
}

export function bounded(ok: boolean, unit: string): void {
  if (!ok)
    throw new PaperError("LIMIT_EXCEEDED", `Guest limit exceeded (${unit})`);
}

// The length check avoids allocating an encoder buffer for overlarge strings.
export function checkBytes(value: string, max: number, unit: string): void {
  bounded(value.length <= max, unit);
  const { TextEncoder } = globalThis as typeof globalThis & {
    TextEncoder: new () => { encode(value: string): Uint8Array };
  };
  bounded(new TextEncoder().encode(value).length <= max, unit);
}

export function invalid(command = false): never {
  throw command
    ? new PaperError("INVALID_COMMAND", "Invalid guest drawing operation")
    : new PaperError("INVALID_INPUT", "Invalid guest request");
}

// Only copy own data properties. Never stringify or post the caller's object.
export function field(value: unknown, key: string, command = false): unknown {
  if (!value || typeof value !== "object" || Array.isArray(value))
    invalid(command);
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  if (descriptor && !("value" in descriptor)) invalid(command);
  return descriptor?.value;
}

export function scalar(
  value: unknown,
  command: boolean,
  min = -6000,
  max = 6000,
): number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < min ||
    value > max
  )
    invalid(command);
  return value === 0 ? 0 : value;
}

export function color(value: unknown, command: boolean): Color {
  if (typeof value !== "string" || !/^#[a-f0-9]{6}$/i.test(value))
    invalid(command);
  return value as Color;
}

export function box(value: unknown, command: boolean): Box {
  return {
    x: scalar(field(value, "x", command), command),
    y: scalar(field(value, "y", command), command),
    width: scalar(field(value, "width", command), command, 0.02),
    height: scalar(field(value, "height", command), command, 0.02),
  };
}

export function point(value: unknown, command: boolean): PathPoint {
  const read = (key: string) => field(value, key, command);
  const p: { -readonly [K in keyof PathPoint]: PathPoint[K] } = {
    x: scalar(read("x"), command),
    y: scalar(read("y"), command),
  };
  for (const key of ["inDx", "inDy", "outDx", "outDy"] as const) {
    const v = read(key);
    if (v !== undefined) p[key] = scalar(v, command);
  }
  return p;
}

function list<T>(
  value: unknown,
  min: number,
  max: number,
  read: (item: unknown) => T,
): T[] {
  if (!Array.isArray(value) || value.length < min) invalid();
  bounded(value.length <= max, "input items");
  const items: T[] = [];
  for (let i = 0; i < value.length; i++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(i));
    if (!descriptor || !("value" in descriptor)) invalid();
    items.push(read(descriptor.value));
  }
  return items;
}

function copyInput(data: unknown): GuestInput {
  const read = (key: string) => field(data, key);
  const seed = scalar(read("seed"), false, 0, 0xffffffff);
  const palette = list(read("palette"), 2, 8, (v) => color(v, false));
  const count = read("count");
  const closed = read("closed");
  const region = read("box");
  const points = read("points");
  const targets = read("targets");
  if (
    !Number.isInteger(seed) ||
    (closed !== undefined && typeof closed !== "boolean")
  )
    invalid();
  if (count !== undefined && !Number.isInteger(count)) invalid();
  return {
    width: scalar(read("width"), false, Number.MIN_VALUE),
    height: scalar(read("height"), false, Number.MIN_VALUE),
    seed,
    palette: palette as [Color, Color, ...Color[]],
    ...(count === undefined
      ? {}
      : { count: scalar(count, false, 1, GUEST_LIMITS.maxCommands) }),
    ...(closed === undefined ? {} : { closed }),
    ...(region === undefined ? {} : { box: box(region, false) }),
    ...(points === undefined
      ? {}
      : {
          points: list(points, 2, GUEST_LIMITS.maxVertices, (v) =>
            point(v, false),
          ),
        }),
    ...(targets === undefined
      ? {}
      : { targets: list(targets, 1, 24, (v) => box(v, false)) }),
  };
}

export function copyRequest(value: unknown): GuestRequest<GuestInput> {
  const id = field(value, "id");
  const source = field(value, "source");
  if (
    typeof id !== "string" ||
    !id.length ||
    id.length > 160 ||
    typeof source !== "string"
  )
    invalid();
  const supplied = field(value, "limits");
  const limits = { ...GUEST_LIMITS };
  for (const key of Object.keys(limits) as (keyof ExecutionLimits)[]) {
    const n = field(supplied, key);
    const min =
      key === "maxMemoryBytes"
        ? 1024 * 1024
        : key === "maxCommands" || key === "maxVertices"
          ? 0
          : 1;
    if (
      typeof n !== "number" ||
      !Number.isSafeInteger(n) ||
      n < min ||
      n > GUEST_LIMITS[key]
    )
      invalid();
    limits[key] = n;
  }
  checkBytes(source, limits.maxSourceBytes, "source bytes");
  if (source.includes("\0")) invalid();
  const input = copyInput(field(value, "input"));
  checkBytes(JSON.stringify(input), limits.maxInputBytes, "input bytes");
  return { id, source, input, limits };
}
