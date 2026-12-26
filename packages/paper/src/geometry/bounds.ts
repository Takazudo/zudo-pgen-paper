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

// Adjacent binary64 value in the direction of positive infinity. Used only
// when rounding has lost part of an enclosure.
function nextUp(value: number): number {
  if (value === 0) return Number.MIN_VALUE;
  const number = new Float64Array([value]);
  const bits = new BigUint64Array(number.buffer);
  bits[0] = bits[0]! + (value > 0 ? 1n : -1n);
  return finite(number[0]!);
}

// FastTwoSum recovers the rounding error of the upper edge. Round outward only
// for an inexact sum rounded down. Exact cancellation (e.g. -s + s) stays 0.
export function upperEdge(origin: number, extent: number): number {
  const high = finite(origin + extent);
  const remainder =
    Math.abs(origin) >= extent
      ? extent - (high - origin)
      : origin - (high - extent);
  if (remainder <= 0 || high === Number.MAX_VALUE) return high;
  const adjacent = nextUp(high);
  // Only recover a maximum that could have produced this stored extent.
  return adjacent - origin === extent ? adjacent : high;
}

// If the subtraction itself lost the maximum, expand the computed extent
// here, while both original coordinates are still available.
function enclosingExtent(low: number, high: number): number {
  const size = finite(high - low);
  return upperEdge(low, size) < high ? nextUp(size) : size;
}

export function boundsOverlap(a: Bounds, b: Bounds): boolean {
  checkBox(a);
  checkBox(b);
  return (
    a.x <= upperEdge(b.x, b.width) &&
    b.x <= upperEdge(a.x, a.width) &&
    a.y <= upperEdge(b.y, b.height) &&
    b.y <= upperEdge(a.y, a.height)
  );
}

function enclose(
  points: Iterable<Point>,
  extent: (low: number, high: number) => number,
): Bounds {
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
    width: extent(left, right),
    height: extent(top, bottom),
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
  // Interchange stores the nearest rounded dimensions. Keep those stable
  // even when a conservative clipping box would need a larger extent.
  return enclose(all(), (low, high) => finite(high - low));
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
  return expandBounds(
    enclose(criticalPoints(), enclosingExtent),
    strokeWidth / 2,
  );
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
