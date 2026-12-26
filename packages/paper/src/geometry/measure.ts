import { PaperError } from "../errors.js";
import type { Point } from "../types.js";
import {
  distance,
  finite,
  invalid,
  mixPoint,
  normal,
  normalize,
  point,
  subtract,
  type Contour,
  type Vector,
} from "./core.js";
import { segments, split, type Cubic } from "./curves.js";

export interface PathSample {
  readonly point: Point;
  readonly tangent: Vector;
  readonly normal: Vector;
}

export interface NearestPoint {
  readonly point: Point;
  readonly offset: number;
  readonly distance: number;
}

export interface PathMeasure {
  readonly length: number;
  at(offset: number): PathSample;
  nearest(query: Point): NearestPoint;
}

/** Fraction along a line segment. Normalize before taking dot products. */
export function projection(a: Point, b: Point, q: Point): number {
  const dx = finite(b.x - a.x),
    dy = finite(b.y - a.y);
  const scale = Math.max(Math.abs(dx), Math.abs(dy));
  if (!scale) return 0;
  const x = dx / scale,
    y = dy / scale;
  const dot = finite(finite(q.x - a.x) * x + finite(q.y - a.y) * y);
  return Math.max(0, Math.min(1, dot / (x * x + y * y) / scale));
}

export function closest(a: Point, b: Point, q: Point): Point {
  return mixPoint(a, b, projection(a, b, q));
}

/** Additional subdivision only. Straight input paths do not spend this budget. */
const maxSplits = 65536;
const maxDepth = 24;
export const defaultTolerance = 0.01;

function* pieces(path: Contour, tolerance: number): Generator<Cubic> {
  if (finite(tolerance) <= 0) invalid("Expected positive tolerance");
  let remaining = maxSplits;
  function* divide(curve: Cubic, depth: number): Generator<Cubic> {
    const [a, b, c, d] = curve;
    const chord = distance(a, d);
    if (a.x === b.x && a.y === b.y && c.x === d.x && c.y === d.y) {
      if (chord > 0) yield curve;
      return;
    }
    const excess =
      finite(distance(a, b) + distance(b, c) + distance(c, d)) - chord;
    // A bound on both controls' distance to the finite chord covers loops,
    // unlike a bound on their distance to its infinite supporting line.
    if (
      excess <= tolerance &&
      distance(b, closest(a, d, b)) <= tolerance &&
      distance(c, closest(a, d, c)) <= tolerance
    ) {
      if (chord > 0) yield curve;
      return;
    }
    if (depth >= maxDepth || remaining-- === 0) {
      throw new PaperError(
        "LIMIT_EXCEEDED",
        "Curve subdivision limit exceeded",
      );
    }
    const [left, right] = split(curve, 0.5);
    yield* divide(left, depth + 1);
    yield* divide(right, depth + 1);
  }
  for (const curve of segments(path)) yield* divide(curve, 0);
}

/**
 * Return the traversal polyline in drawing units. A nontrivial closed
 * contour repeats its first anchor at the end. Consecutive duplicates drop.
 */
export function flattenPath(
  path: Contour,
  tolerance = defaultTolerance,
): Point[] {
  const result: Point[] = [];
  for (const [a, , , d] of pieces(path, tolerance)) {
    if (!result.length) result.push(point(a.x, a.y));
    result.push(point(d.x, d.y));
  }
  const first = path.points[0]!;
  return result.length ? result : [point(first.x, first.y)];
}

function direction([a, b, c, d]: Cubic, t: number): Vector {
  const ab = subtract(b, a),
    bc = subtract(c, b),
    cd = subtract(d, c);
  const derivative = mixPoint(mixPoint(ab, bc, t), mixPoint(bc, cd, t), t);
  if (derivative.x || derivative.y) return normalize(derivative);
  // Coincident end controls have a zero first derivative.
  const adjacent =
    t === 0 ? subtract(c, a) : t === 1 ? subtract(d, b) : point(0, 0);
  return normalize(adjacent.x || adjacent.y ? adjacent : subtract(d, a));
}

/** Cache the length table for repeated binary searches over one contour. */
export function measurePath(
  path: Contour,
  tolerance = defaultTolerance,
): PathMeasure {
  const edges: { curve: Cubic; start: number; length: number }[] = [];
  let length = 0;
  for (const [a, b, c, d] of pieces(path, tolerance)) {
    const chord = distance(a, d);
    edges.push({
      curve: [point(a.x, a.y), b, c, point(d.x, d.y)],
      start: length,
      length: chord,
    });
    length = finite(length + chord);
  }
  const anchor = point(path.points[0]!.x, path.points[0]!.y);
  return {
    length,
    at(offset) {
      const s = Math.min(length, Math.max(0, finite(offset)));
      if (!edges.length)
        return {
          point: { ...anchor },
          tangent: point(0, 0),
          normal: point(0, 0),
        };
      let lo = 0,
        hi = edges.length;
      while (lo + 1 < hi) {
        const mid = Math.floor((lo + hi) / 2);
        if (edges[mid]!.start <= s) lo = mid;
        else hi = mid;
      }
      const edge = edges[lo]!;
      const t = s === length ? 1 : Math.min(1, (s - edge.start) / edge.length);
      const tangent = direction(edge.curve, t);
      return {
        point: mixPoint(edge.curve[0], edge.curve[3], t),
        tangent,
        normal: normal(tangent),
      };
    },
    nearest(query) {
      let best: NearestPoint = {
        point: { ...anchor },
        offset: 0,
        distance: distance(anchor, query),
      };
      for (const {
        curve: [a, , , b],
        start,
        length,
      } of edges) {
        const t = projection(a, b, query);
        const q = mixPoint(a, b, t),
          gap = distance(q, query);
        if (gap < best.distance)
          best = {
            point: q,
            offset: finite(start + length * t),
            distance: gap,
          };
      }
      return best;
    },
  };
}

export function pathLength(
  path: Contour,
  tolerance = defaultTolerance,
): number {
  let length = 0;
  for (const [a, , , b] of pieces(path, tolerance))
    length = finite(length + distance(a, b));
  return length;
}

export function nearestPoint(
  path: Contour,
  query: Point,
  tolerance = defaultTolerance,
): NearestPoint {
  return measurePath(path, tolerance).nearest(query);
}

/** Equidistant samples include both open endpoints and omit a closed seam duplicate. */
export function resamplePath(
  path: Contour,
  count: number,
  tolerance = defaultTolerance,
): Point[] {
  if (!Number.isSafeInteger(count) || count < 1)
    invalid("Expected a positive sample count");
  if (count > 1_000_000)
    throw new PaperError("LIMIT_EXCEEDED", "Too many samples");
  const table = measurePath(path, tolerance);
  const steps = path.closed ? count : Math.max(1, count - 1);
  return Array.from(
    { length: count },
    (_, i) => table.at((i / steps) * table.length).point,
  );
}
