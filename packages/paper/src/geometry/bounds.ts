import type { Box, DrawingCommand, PathPoint, Point } from "../types.js";
import { finite, invalid, type Bounds, type Contour } from "./core.js";
import { cubicAt, cubicControls, extrema, segments } from "./curves.js";

export function checkBox(box: Box): void {
  if (finite(box.width) < 0 || finite(box.height) < 0)
    invalid("Negative extent");
  finite(finite(box.x) + box.width);
  finite(finite(box.y) + box.height);
}

/** Positive padding expands the rectangle. Negative padding insets it. */
export function expandBounds(box: Bounds, padding: number): Bounds {
  checkBox(box);
  finite(padding);
  const result = {
    x: finite(box.x - padding),
    y: finite(box.y - padding),
    width: finite(box.width + 2 * padding),
    height: finite(box.height + 2 * padding),
  };
  checkBox(result);
  return result;
}

// Reconstructing a maximum as origin + (max - origin) can round inward.
// Accept a candidate that produces the very same stored extent, without
// enlarging unrelated rectangles by an absolute or scene-wide epsilon.
export function upperEdge(
  origin: number,
  extent: number,
  candidate: number,
): number {
  const high = origin + extent;
  return candidate > high && candidate - origin === extent ? candidate : high;
}

export function boundsOverlap(a: Bounds, b: Bounds): boolean {
  checkBox(a);
  checkBox(b);
  return (
    a.x <= upperEdge(b.x, b.width, a.x) &&
    b.x <= upperEdge(a.x, a.width, b.x) &&
    a.y <= upperEdge(b.y, b.height, a.y) &&
    b.y <= upperEdge(a.y, a.height, b.y)
  );
}

function enclose(points: Iterable<Point>): Bounds {
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  for (const p of points) {
    left = Math.min(left, finite(p.x));
    top = Math.min(top, finite(p.y));
    right = Math.max(right, p.x);
    bottom = Math.max(bottom, p.y);
  }
  if (left === Infinity) invalid("Expected at least one point");
  return {
    x: finite(left),
    y: finite(top),
    width: finite(right - left),
    height: finite(bottom - top),
  };
}

/** Layer framing includes all handles, even at the ends of an open contour. */
export function controlBounds(points: readonly PathPoint[]): Bounds {
  function* all() {
    for (const p of points) {
      yield p;
      yield* cubicControls(p, p);
    }
  }
  return enclose(all());
}

/** Exact centerline extrema, optionally expanded for round joins and caps. */
export function pathBounds(path: Contour, strokeWidth = 0): Bounds {
  if (finite(strokeWidth) < 0) invalid("Negative stroke width");
  function* criticalPoints() {
    yield* path.points;
    for (const curve of segments(path)) {
      const [a, b, c, d] = curve;
      for (const axis of ["x", "y"] as const) {
        for (const t of extrema(a[axis], b[axis], c[axis], d[axis]))
          yield cubicAt(curve, t);
      }
    }
  }
  return expandBounds(enclose(criticalPoints()), strokeWidth / 2);
}

export function commandBounds(
  command: DrawingCommand,
  includeStroke = false,
): Bounds {
  const width = includeStroke ? finite(command.stroke) : 0;
  if (width < 0) invalid("Negative stroke width");
  return command.type === "path"
    ? pathBounds(command, width)
    : expandBounds(command.box, width / 2);
}
