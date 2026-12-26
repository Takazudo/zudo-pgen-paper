import { PaperError } from "./errors.js";
import {
  DRAWING_VERSION,
  type Box,
  type Color,
  type Drawing,
  type DrawingCommand,
  type DrawingLimits,
  type PathPoint,
  type Style,
} from "./types.js";

function invalid(field: string): never {
  throw new PaperError(
    "INVALID_COMMAND",
    `Invalid drawing command at ${field}`,
  );
}

function object(value: unknown, field: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    invalid(field);
  return value as Record<string, unknown>;
}

function finite(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) invalid(field);
  return value === 0 ? 0 : value;
}

export function isColor(value: unknown): value is Color {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
}

function color(value: unknown, field: string): Color {
  if (!isColor(value)) invalid(field);
  return value;
}

export function readStyle(data: Record<string, unknown>, field: string): Style {
  const stroke = finite(data.stroke, field + ".stroke");
  const fill = data.fill === null ? null : color(data.fill, field + ".fill");
  if (stroke < 0 || (stroke === 0 && fill === null)) invalid(field + ".stroke");
  const opacity =
    data.opacity === undefined
      ? undefined
      : finite(data.opacity, field + ".opacity");
  if (opacity !== undefined && (opacity < 0 || opacity > 1))
    invalid(field + ".opacity");
  const { lineJoin, lineCap } = data;
  if (
    lineJoin !== undefined &&
    lineJoin !== "round" &&
    lineJoin !== "bevel" &&
    lineJoin !== "miter"
  )
    invalid(field + ".lineJoin");
  if (
    lineCap !== undefined &&
    lineCap !== "round" &&
    lineCap !== "butt" &&
    lineCap !== "square"
  )
    invalid(field + ".lineCap");
  return {
    ink: color(data.ink, field + ".ink"),
    stroke,
    fill,
    ...(opacity === undefined ? {} : { opacity }),
    ...(lineJoin === undefined ? {} : { lineJoin }),
    ...(lineCap === undefined ? {} : { lineCap }),
  };
}

export function readBox(value: unknown, field: string): Box {
  const box = object(value, field);
  const width = finite(box.width, field + ".width");
  const height = finite(box.height, field + ".height");
  if (width <= 0 || height <= 0) invalid(field);
  return {
    x: finite(box.x, field + ".x"),
    y: finite(box.y, field + ".y"),
    width,
    height,
  };
}

function readPoint(value: unknown, field: string): PathPoint {
  const point = object(value, field);
  const handle = (key: string) =>
    point[key] === undefined ? 0 : finite(point[key], field + "." + key);
  return {
    x: finite(point.x, field + ".x"),
    y: finite(point.y, field + ".y"),
    inDx: handle("inDx"),
    inDy: handle("inDy"),
    outDx: handle("outDx"),
    outDy: handle("outDy"),
  };
}

function validateLimit(limit: number, unit: string) {
  if (!Number.isSafeInteger(limit) || limit < 0) {
    throw new PaperError("INVALID_INPUT", `Invalid ${unit} limit`);
  }
}

function checkLimit(count: number, limit: number, unit: string) {
  if (count > limit) throw new PaperError("LIMIT_EXCEEDED", `Too many ${unit}`);
}

/** Validate decoded JSON and reconstruct plain data. Limit input bytes before decoding guest data. */
export function parseDrawing(value: unknown, limits?: DrawingLimits): Drawing {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new PaperError("INVALID_INPUT", "Expected a drawing object");
  }
  const data = value as Record<string, unknown>;
  const version = data.version;
  if (
    typeof version !== "number" ||
    !Number.isSafeInteger(version) ||
    version <= 0
  ) {
    throw new PaperError(
      "INVALID_INPUT",
      "Expected a positive integer drawing version",
    );
  }
  if (version !== DRAWING_VERSION) {
    throw new PaperError("UNSUPPORTED_VERSION", "Expected drawing version 1");
  }
  const list: unknown = data.commands;
  if (!Array.isArray(list))
    throw new PaperError("INVALID_INPUT", "Expected commands");
  if (limits !== undefined) {
    if (limits === null || typeof limits !== "object") {
      throw new PaperError("INVALID_INPUT", "Expected drawing limits");
    }
    validateLimit(limits.maxCommands, "commands");
    validateLimit(limits.maxVertices, "vertices");
    checkLimit(list.length, limits.maxCommands, "commands");
  }

  let vertices = 0;
  const commands = Array.from(list, (entry: unknown, i): DrawingCommand => {
    const field = `commands[${i}]`;
    const command = object(entry, field);
    const style = readStyle(command, field);
    switch (command.type) {
      case "rect": {
        const radius =
          command.radius === undefined
            ? 0
            : finite(command.radius, field + ".radius");
        if (radius < 0) invalid(field + ".radius");
        return {
          type: "rect",
          box: readBox(command.box, field + ".box"),
          radius,
          ...style,
        };
      }
      case "ellipse":
        return {
          type: "ellipse",
          box: readBox(command.box, field + ".box"),
          ...style,
        };
      case "path": {
        if (!Array.isArray(command.points) || command.points.length < 2)
          invalid(field + ".points");
        if (typeof command.closed !== "boolean") invalid(field + ".closed");
        vertices += command.points.length;
        if (limits !== undefined)
          checkLimit(vertices, limits.maxVertices, "vertices");
        const points = Array.from(command.points, (point: unknown, j) =>
          readPoint(point, `${field}.points[${j}]`),
        );
        return { type: "path", points, closed: command.closed, ...style };
      }
      default:
        return invalid(field + ".type");
    }
  });
  return { version: DRAWING_VERSION, commands };
}

export function createDrawing(
  commands: readonly DrawingCommand[],
  limits?: DrawingLimits,
): Drawing {
  return parseDrawing({ version: DRAWING_VERSION, commands }, limits);
}
