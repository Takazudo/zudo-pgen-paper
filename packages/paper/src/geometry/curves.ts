import type { PathPoint, Point } from "../types.js";
import {
  checkAnchor,
  checkPath,
  finite,
  invalid,
  mix,
  mixPoint,
  point,
  type Contour,
} from "./core.js";

export type Cubic = readonly [Point, Point, Point, Point];

// Each finite binary64 value is an integer multiple of 2^-1074. Use
// those units for exact orientation when ordinary products cancel.
const binary64 = new Float64Array(1);
const bits = new BigUint64Array(binary64.buffer);
export function units(value: number): bigint {
  binary64[0] = Math.abs(value);
  const raw = bits[0]!;
  const exponent = raw >> 52n;
  const leading = 1n << 52n;
  const n =
    exponent === 0n
      ? raw
      : ((raw & (leading - 1n)) + leading) << (exponent - 1n);
  return value < 0 ? -n : n;
}

export function determinant(a: Point, b: Point, p: Point): bigint {
  const x = units(a.x),
    y = units(a.y);
  return (
    (units(b.x) - x) * (units(p.y) - y) - (units(b.y) - y) * (units(p.x) - x)
  );
}

// A monotone collinear cubic walks its chord. Check order as well as
// collinearity so that even a very small backtracking loop is preserved.
export function isLine([a, b, c, d]: Cubic): boolean {
  if (a.x === b.x && a.y === b.y && c.x === d.x && c.y === d.y) return true;
  const dx = finite(d.x - a.x),
    dy = finite(d.y - a.y);
  const axis = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
  if (a[axis] === d[axis]) return false;
  const ordered =
    a[axis] < d[axis]
      ? a[axis] <= b[axis] && b[axis] <= c[axis] && c[axis] <= d[axis]
      : a[axis] >= b[axis] && b[axis] >= c[axis] && c[axis] >= d[axis];
  if (!ordered) return false;
  if (!dx) return b.x === a.x && c.x === a.x;
  if (!dy) return b.y === a.y && c.y === a.y;
  const onLine = (p: Point) =>
    (p.x === a.x && p.y === a.y) ||
    (p.x === d.x && p.y === d.y) ||
    ((p.x - a.x) / dx === (p.y - a.y) / dy && determinant(a, d, p) === 0n);
  return onLine(b) && onLine(c);
}

// Scalar de Casteljau for projected distances and signed line distances.
export function cubicValue(
  a: number,
  b: number,
  c: number,
  d: number,
  t: number,
): number {
  const mid = mix(b, c, t);
  return mix(mix(mix(a, b, t), mid, t), mix(mid, mix(c, d, t), t), t);
}

// Positive IEEE 754 bit patterns are ordered like their values. Search the
// representable parameters, including tiny offsets near zero, until no
// interior float remains. At most 62 probes cover every interval in [0,1].
export function bisect(
  lo: number,
  hi: number,
  value: (t: number) => number,
): number {
  const floats = new Float64Array([lo, hi, 0]);
  const words = new BigUint64Array(floats.buffer);
  const sign = Math.sign(value(lo));
  if (!sign) return lo;
  while (words[1]! - words[0]! > 1n) {
    words[2] = (words[0]! + words[1]!) >> 1n;
    const mid = floats[2]!,
      v = value(mid);
    if (v === 0) return mid;
    words[Math.sign(v) === sign ? 0 : 1] = words[2]!;
  }
  const left = floats[0]!,
    right = floats[1]!;
  return Math.abs(value(left)) < Math.abs(value(right)) ? left : right;
}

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
