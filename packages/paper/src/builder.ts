import { createDrawing, isColor, readBox, readStyle } from "./drawing.js";
import { PaperError } from "./errors.js";
import {
  finite,
  localToCanvas,
  mix,
  multiply,
  subtract,
  transformPathPoint,
  transformVector,
  type Matrix,
} from "./geometry.js";
import { createPaperRandom, createRandom } from "./random.js";
import type {
  Box,
  Color,
  Draw,
  Drawing,
  DrawingApi,
  DrawingCommand,
  DrawingInput,
  DrawingLimits,
  PathPoint,
  Point,
  Style,
} from "./types.js";

export interface DrawingBuilder {
  readonly api: DrawingApi;
  /** One ordered vector operation. A future raster result needs its own image data
   * and dimensions, separate from the versioned vector commands. */
  finish(): Drawing;
}

interface State {
  readonly style: Style;
  readonly matrix: Matrix;
}

const identity: Matrix = [1, 0, 0, 1, 0, 0];

function paletteColor(palette: readonly Color[], t: number): Color {
  const n = Math.max(0, Math.min(finite(t), 1)) * (palette.length - 1);
  const index = Math.min(Math.floor(n), palette.length - 2);
  const channel = (i: number, offset: number) =>
    Number.parseInt(palette[i]!.slice(offset, offset + 2), 16);
  let hex = "#";
  for (const offset of [1, 3, 5]) {
    const value = mix(
      channel(index, offset),
      channel(index + 1, offset),
      n - index,
    );
    hex += Math.round(value).toString(16).padStart(2, "0");
  }
  return hex as Color;
}

// Only shapes that cannot retain their native box need a path. Each quarter
// arc uses a tangent cubic. Preserve straight edges between rounded corners.
function outline(box: Box, radius: number | null): PathPoint[] {
  const { x, y, width, height } = box;
  const right = finite(x + width);
  const bottom = finite(y + height);
  const k = (4 * (Math.SQRT2 - 1)) / 3;
  if (radius === null) {
    const rx = width / 2,
      ry = height / 2;
    return [
      { x: x + rx, y, inDx: -k * rx, outDx: k * rx },
      { x: right, y: y + ry, inDy: -k * ry, outDy: k * ry },
      { x: x + rx, y: bottom, inDx: k * rx, outDx: -k * rx },
      { x, y: y + ry, inDy: k * ry, outDy: -k * ry },
    ];
  }
  if (radius === 0) {
    return [
      { x, y },
      { x: right, y },
      { x: right, y: bottom },
      { x, y: bottom },
    ];
  }
  const r = Math.min(radius, width / 2, height / 2);
  return [
    { x: x + r, y, inDx: -k * r },
    { x: right - r, y, outDx: k * r },
    { x: right, y: y + r, inDy: -k * r },
    { x: right, y: bottom - r, outDy: k * r },
    { x: right - r, y: bottom, inDx: k * r },
    { x: x + r, y: bottom, outDx: -k * r },
    { x, y: bottom - r, inDy: k * r },
    { x, y: y + r, outDy: -k * r },
  ];
}

function shape(
  box: Box,
  radius: number | null,
  { style, matrix }: State,
): DrawingCommand {
  box = readBox(box, "box");
  if (radius !== null && (!Number.isFinite(radius) || radius < 0)) {
    throw new PaperError("INVALID_COMMAND", "Invalid radius");
  }
  const [a, b, c, d] = matrix;
  const axisAligned = (b === 0 && c === 0) || (a === 0 && d === 0);
  const sx = Math.abs(a || b),
    sy = Math.abs(c || d);
  if (axisAligned && sx && sy && (!radius || sx === sy)) {
    const origin = localToCanvas(box, matrix);
    const size = transformVector({ x: box.width, y: box.height }, matrix);
    const transformed = {
      x: origin.x + Math.min(0, size.x),
      y: origin.y + Math.min(0, size.y),
      width: Math.abs(size.x),
      height: Math.abs(size.y),
    };
    return radius === null
      ? { type: "ellipse", box: transformed, ...style }
      : { type: "rect", box: transformed, radius: radius * sx, ...style };
  }
  // Rotation, reflection or uniform scaling of a circle still gives a circle.
  if (
    radius === null &&
    box.width === box.height &&
    ((a === d && b === -c) || (a === -d && b === c)) &&
    (a || b)
  ) {
    const r = box.width / 2;
    const center = localToCanvas({ x: box.x + r, y: box.y + r }, matrix);
    const size = Math.hypot(a, b) * box.width;
    return {
      type: "ellipse",
      box: {
        x: center.x - size / 2,
        y: center.y - size / 2,
        width: size,
        height: size,
      },
      ...style,
    };
  }
  const points = outline(box, radius).map((p) => transformPathPoint(p, matrix));
  return {
    type: "path",
    points,
    closed: true,
    ...style,
    lineJoin: style.lineJoin ?? "miter",
  };
}

function point(p: Point): Point {
  if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y))
    throw new PaperError("INVALID_COMMAND", "Expected a finite point");
  return { x: p.x, y: p.y };
}

function synchronous(result: unknown) {
  if (result === undefined) return;
  const ignore = () => {};
  try {
    // Observe the original native rejection even if the promise shadows then
    // or catch. The intrinsic also accepts promises from other realms.
    void Promise.prototype.then.call(result, ignore, ignore);
  } catch {
    // A structural thenable lacks the native promise slots. Assimilation
    // observes its rejection and catches throwing then methods and getters.
    void new Promise<unknown>((resolve) => resolve(result)).catch(ignore);
  }
  throw new PaperError(
    "EXECUTION_FAILED",
    "Expected a synchronous callback returning void",
  );
}

/** The callback can retain a method separately from its receiver. Guard each
 * method and close the scope before examining even a synchronous then getter. */
function invokeGroup(
  api: DrawingApi,
  callback: (scope: DrawingApi) => void,
): unknown {
  let active = true;
  function assertActive() {
    if (!active)
      throw new PaperError("EXECUTION_FAILED", "Drawing group has ended");
  }
  function guard<Args extends unknown[], Result>(
    method: (...args: Args) => Result,
  ) {
    return (...args: Args) => {
      assertActive();
      return method(...args);
    };
  }
  const scoped: DrawingApi = {
    get palette() {
      assertActive();
      return api.palette;
    },
    mix: guard(api.mix),
    color: guard(api.color),
    random: guard(api.random),
    rect: guard(api.rect),
    ellipse: guard(api.ellipse),
    circle: guard(api.circle),
    line: guard(api.line),
    polyline: guard(api.polyline),
    path: guard(api.path),
    bezier: guard(api.bezier),
    style: guard(api.style),
    transform: guard(api.transform),
    save: guard(api.save),
    restore: guard(api.restore),
    group: guard(api.group),
  };
  try {
    return callback(Object.freeze(scoped));
  } finally {
    active = false;
  }
}

function checkInput(input: DrawingInput) {
  if (
    !input ||
    !Number.isFinite(input.width) ||
    input.width <= 0 ||
    !Number.isFinite(input.height) ||
    input.height <= 0 ||
    !Array.isArray(input.palette) ||
    input.palette.length < 2 ||
    !Array.from(input.palette).every(isColor)
  ) {
    throw new PaperError(
      "INVALID_INPUT",
      "Expected positive dimensions and a palette of hex colors",
    );
  }
}

/** Create one isolated command buffer for a trusted synchronous drawing. */
export function createDrawingBuilder(
  input: DrawingInput,
  limits?: DrawingLimits,
): DrawingBuilder {
  checkInput(input);
  createDrawing([], limits);
  const budget = limits && { ...limits };
  const palette = Object.freeze([...input.palette] as const);
  const initialSeed = input.seed;
  let nextRandom = createPaperRandom(initialSeed);
  let randomWord: number | undefined;
  const commands: DrawingCommand[] = [];
  let vertices = 0;
  let state: State = {
    matrix: identity,
    style: { ink: palette[0], stroke: 5, fill: null },
  };
  let stack: State[] = [];

  function styled(options?: Partial<Style>): State {
    return options === undefined
      ? state
      : {
          matrix: state.matrix,
          style: readStyle({ ...state.style, ...options }, "style"),
        };
  }

  function emit(command: DrawingCommand, matrix: Matrix = identity) {
    const remaining = budget && {
      maxCommands: budget.maxCommands - commands.length,
      maxVertices: budget.maxVertices - vertices,
    };
    // Bound and validate anchors before transforming user-supplied points.
    // Shape outlines are already in drawing space and count toward the same budget.
    let saved = createDrawing([command], remaining).commands[0]!;
    if (saved.type === "path" && matrix !== identity) {
      saved = {
        ...saved,
        points: saved.points.map((p) => transformPathPoint(p, matrix)),
      };
    }
    commands.push(saved);
    if (saved.type === "path") vertices += saved.points.length;
  }

  function path(
    points: readonly PathPoint[],
    closed: boolean,
    options?: Partial<Style>,
  ) {
    const { style, matrix } = styled(options);
    emit({ type: "path", closed, ...style, points }, matrix);
  }

  const api: DrawingApi = {
    palette,
    mix,
    random() {
      const sample = nextRandom();
      // The stream returns its current uint32 word divided by 2^32. Keep a
      // constant-size checkpoint even for groups with many random draws.
      randomWord = sample * 2 ** 32;
      return sample;
    },
    color: (t) => paletteColor(palette, t),
    rect(box, options) {
      const radius = options?.radius === undefined ? 0 : options.radius;
      if (radius === null)
        throw new PaperError("INVALID_COMMAND", "Invalid radius");
      emit(shape(box, radius, styled(options)));
    },
    ellipse(box, options) {
      emit(shape(box, null, styled(options)));
    },
    circle(center, radius, options) {
      const { x, y } = point(center);
      if (!Number.isFinite(radius) || radius <= 0)
        throw new PaperError("INVALID_COMMAND", "Expected a positive radius");
      emit(
        shape(
          {
            x: x - radius,
            y: y - radius,
            width: 2 * radius,
            height: 2 * radius,
          },
          null,
          styled(options),
        ),
      );
    },
    line(from, to, options) {
      path([point(from), point(to)], false, options);
    },
    polyline(points, options) {
      if (!Array.isArray(points))
        throw new PaperError("INVALID_COMMAND", "Expected points");
      if (
        budget &&
        (commands.length >= budget.maxCommands ||
          points.length > budget.maxVertices - vertices)
      )
        throw new PaperError(
          "LIMIT_EXCEEDED",
          "Polyline exceeds drawing limits",
        );
      path(
        points.map(point),
        options?.closed === undefined ? false : options.closed,
        options,
      );
    },
    path(points, options) {
      path(
        points,
        options?.closed === undefined ? false : options.closed,
        options,
      );
    },
    bezier(from, control1, control2, to, options) {
      const a = point(from),
        b = point(to),
        outgoing = subtract(point(control1), a),
        incoming = subtract(point(control2), b);
      path(
        [
          { ...a, outDx: outgoing.x, outDy: outgoing.y },
          { ...b, inDx: incoming.x, inDy: incoming.y },
        ],
        false,
        options,
      );
    },
    style(options) {
      state = styled(options);
    },
    transform(matrix) {
      if (!Array.isArray(matrix) || matrix.length !== 6)
        throw new PaperError(
          "INVALID_INPUT",
          "Expected six matrix coefficients",
        );
      state = { ...state, matrix: multiply(state.matrix, matrix) };
    },
    save() {
      stack.push(state);
    },
    restore() {
      const saved = stack.pop();
      if (!saved)
        throw new PaperError("INVALID_INPUT", "No saved drawing state");
      state = saved;
    },
    group(callback) {
      const outer = {
        stack,
        state,
        count: commands.length,
        vertices,
        randomWord,
      };
      stack = [];
      try {
        synchronous(invokeGroup(api, callback));
      } catch (error) {
        commands.length = outer.count;
        vertices = outer.vertices;
        if (randomWord !== outer.randomWord) {
          randomWord = outer.randomWord;
          // Only the original Paper seed treats zero as a request for 31.
          nextRandom =
            randomWord === undefined
              ? createPaperRandom(initialSeed)
              : createRandom(randomWord);
        }
        throw error;
      } finally {
        stack = outer.stack;
        state = outer.state;
      }
    },
  };
  return {
    api: Object.freeze(api),
    finish: () => createDrawing(commands, budget),
  };
}

/** Synchronous adapter for trusted functions. Never pass untrusted code here. */
export function buildDrawing<Input extends DrawingInput>(
  draw: Draw<Input>,
  input: Input,
  limits?: DrawingLimits,
): Drawing {
  const builder = createDrawingBuilder(input, limits);
  synchronous(draw(builder.api, input));
  return builder.finish();
}
