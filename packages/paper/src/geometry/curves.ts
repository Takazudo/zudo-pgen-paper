import type { PathPoint, Point } from "../types.js";
import {
  checkAnchor,
  checkPath,
  finite,
  invalid,
  mixPoint,
  point,
  type Contour,
} from "./core.js";

export type Cubic = readonly [Point, Point, Point, Point];

/** Absolute controls of the directed segment a → b. */
export function cubicControls(
  a: PathPoint,
  b: PathPoint,
): readonly [Point, Point] {
  checkAnchor(a);
  checkAnchor(b);
  return [
    point(a.x + (a.outDx ?? 0), a.y + (a.outDy ?? 0)),
    point(b.x + (b.inDx ?? 0), b.y + (b.inDy ?? 0)),
  ];
}

export function* segments(path: Contour): Generator<Cubic> {
  checkPath(path);
  const { points, closed } = path;
  const n = points.length;
  for (let i = 1; i < n + (closed && n > 1 ? 1 : 0); i++) {
    const a = points[i - 1]!,
      b = points[i % n]!;
    yield [a, ...cubicControls(a, b), b];
  }
}

export function split([a, b, c, d]: Cubic, t: number): readonly [Cubic, Cubic] {
  const ab = mixPoint(a, b, t),
    bc = mixPoint(b, c, t),
    cd = mixPoint(c, d, t);
  const left = mixPoint(ab, bc, t),
    right = mixPoint(bc, cd, t);
  const middle = mixPoint(left, right, t);
  return [
    [a, ab, left, middle],
    [middle, right, cd, d],
  ];
}

export function cubicAt(curve: Cubic, t: number): Point {
  if (finite(t) < 0 || t > 1) invalid("Expected a parameter in [0, 1]");
  return split(curve, t)[0][3];
}

/** Interior derivative roots for a scalar Bézier, using a cancellation-safe quadratic. */
export function extrema(
  p0: number,
  p1: number,
  p2: number,
  p3: number,
): number[] {
  const u = finite(p1 - p0),
    v = finite(p2 - p1),
    w = finite(p3 - p2);
  const size = Math.max(Math.abs(u), Math.abs(v), Math.abs(w));
  if (!size) return [];
  const c = u / size,
    b = v / size - c,
    a = w / size - v / size - b;
  const discriminant = b * b - a * c;
  if (discriminant < 0) return [];
  const root = Math.sqrt(discriminant);
  const q = -b - (b < 0 ? -root : root);
  const values: number[] = [];
  if (q !== 0) {
    if (a !== 0) values.push(q / a);
    if (discriminant !== 0) values.push(c / q);
  }
  return values.filter((t) => t > 0 && t < 1);
}
