import { parseDrawing } from "./drawing.js";
import {
  bounded,
  box,
  checkBytes,
  color,
  field,
  invalid,
  point,
  scalar,
} from "./guest-data.js";
import type { GuestRequest } from "./execution.js";
import type {
  Drawing,
  DrawingApi,
  DrawingInput,
  DrawingLimits,
  Point,
  Style,
} from "./types.js";

export type BuilderFactory = (
  input: DrawingInput,
  limits: DrawingLimits,
) => { readonly api: DrawingApi; finish(): Drawing };

// P01 callers can provide only the v1 primitives. Extended calls require
// the corresponding capability on the trusted drawing builder.
type Paint = Partial<Style> & {
  opacity?: number;
  lineCap?: "butt" | "round" | "square";
  lineJoin?: "round" | "bevel" | "miter";
};
type ReplayApi = DrawingApi & {
  style?(options: Paint): void;
  save?(): void;
  restore?(): void;
  transform?(
    matrix: readonly [number, number, number, number, number, number],
  ): void;
};

function paint(value: unknown): Paint {
  const read = (key: string) => field(value, key, true);
  const ink = read("ink"),
    stroke = read("stroke"),
    fill = read("fill");
  const opacity = read("opacity"),
    lineCap = read("lineCap"),
    lineJoin = read("lineJoin");
  if (
    lineCap !== undefined &&
    lineCap !== "butt" &&
    lineCap !== "round" &&
    lineCap !== "square"
  )
    invalid(true);
  if (
    lineJoin !== undefined &&
    lineJoin !== "round" &&
    lineJoin !== "bevel" &&
    lineJoin !== "miter"
  )
    invalid(true);
  return {
    ...(ink === undefined ? {} : { ink: color(ink, true) }),
    ...(fill === undefined
      ? {}
      : { fill: fill === null ? null : color(fill, true) }),
    ...(stroke === undefined ? {} : { stroke: scalar(stroke, true, 0, 180) }),
    ...(opacity === undefined ? {} : { opacity: scalar(opacity, true, 0, 1) }),
    ...(lineCap === undefined ? {} : { lineCap }),
    ...(lineJoin === undefined ? {} : { lineJoin }),
  };
}

function xy(value: unknown): Point {
  const { x, y } = point(value, true);
  return { x, y };
}

function checkedDrawing(drawing: Drawing, request: GuestRequest): Drawing {
  const result = parseDrawing(drawing, request.limits);
  for (const mark of result.commands) {
    paint(mark);
    if (mark.type === "path") {
      for (const anchor of mark.points) point(anchor, true);
    } else {
      box(mark.box, true);
      if (mark.type === "rect") scalar(mark.radius ?? 0, true, 0);
    }
  }
  checkBytes(
    JSON.stringify(result),
    request.limits.maxOutputBytes,
    "drawing bytes",
  );
  return result;
}

// The worker returns text only. Neither operation names nor properties
// supplied by the VM are ever used for dynamic dispatch.
export function replay(
  encoded: unknown,
  request: GuestRequest,
  createBuilder: BuilderFactory,
): Drawing {
  const { limits, input } = request;
  if (typeof encoded !== "string") invalid(true);
  checkBytes(encoded, limits.maxOutputBytes, "output bytes");
  let operations: unknown;
  try {
    operations = JSON.parse(encoded);
  } catch {
    invalid(true);
  }
  if (!Array.isArray(operations)) invalid(true);
  bounded(operations.length <= 1024, "operations");
  const builder = createBuilder(input, limits);
  const api: ReplayApi = builder.api;
  let depth = 0,
    marks = 0,
    vertices = 0;
  const consume = (n = 0) => {
    bounded(++marks <= limits.maxCommands, "commands");
    vertices += n;
    bounded(vertices <= limits.maxVertices, "vertices");
  };

  for (const operation of operations) {
    if (!Array.isArray(operation)) invalid(true);
    const [kind, a, b, options] = operation;
    const arity = (n: number) => {
      if (operation.length !== n + 1) invalid(true);
    };
    switch (kind) {
      case "save":
        arity(0);
        bounded(++depth <= 32, "state depth");
        if (!api.save) invalid(true);
        api.save();
        break;
      case "restore":
        arity(0);
        if (!depth-- || !api.restore) invalid(true);
        api.restore();
        break;
      case "style":
        arity(1);
        if (!api.style) invalid(true);
        api.style(paint(a));
        break;
      case "transform": {
        arity(1);
        if (!api.transform || !Array.isArray(a) || a.length !== 6)
          invalid(true);
        const n = (i: number) => scalar(a[i], true);
        api.transform([n(0), n(1), n(2), n(3), n(4), n(5)]);
        break;
      }
      case "rect": {
        arity(2);
        consume();
        const radius = field(b, "radius", true);
        api.rect(box(a, true), {
          ...paint(b),
          radius: radius === undefined ? 0 : scalar(radius, true, 0),
        });
        break;
      }
      case "ellipse":
        arity(2);
        consume();
        api.ellipse(box(a, true), paint(b));
        break;
      case "line":
        arity(3);
        consume(2);
        api.line(xy(a), xy(b), paint(options));
        break;
      case "path":
      case "polyline": {
        arity(2);
        if (!Array.isArray(a) || a.length < 2) invalid(true);
        consume(a.length);
        const closed = field(b, "closed", true);
        if (closed !== undefined && typeof closed !== "boolean") invalid(true);
        const points = a.map((p: unknown) =>
          kind === "path" ? point(p, true) : xy(p),
        );
        api.path(points, { ...paint(b), closed: closed ?? false });
        break;
      }
      default:
        invalid(true);
    }
  }
  if (depth !== 0) invalid(true);
  return checkedDrawing(builder.finish(), request);
}
