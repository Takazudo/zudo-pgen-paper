import type { PathPoint, Point } from "../types.js";
import {
  checkAnchor,
  finite,
  invalid,
  point,
  polar,
  type Vector,
} from "./core.js";

/** Column vectors, x' = ax + cy + e, y' = bx + dy + f. */
export type Matrix = readonly [
  a: number,
  b: number,
  c: number,
  d: number,
  e: number,
  f: number,
];

function matrix(
  a: number,
  b: number,
  c: number,
  d: number,
  e: number,
  f: number,
): Matrix {
  return [finite(a), finite(b), finite(c), finite(d), finite(e), finite(f)];
}

export function translate(x: number, y: number): Matrix {
  return matrix(1, 0, 0, 1, x, y);
}

export function rotate(radians: number): Matrix {
  // Adapters can preserve a native rectangle or ellipse at exact right angles.
  // Do not snap a nearby rotation or a caller's small affine shear.
  const angle = finite(radians) % (2 * Math.PI);
  const quarter = Math.PI / 2;
  if (angle === 0) return scale(1);
  if (Math.abs(angle) === Math.PI) return scale(-1);
  if (angle === quarter || angle === -3 * quarter) return [0, 1, -1, 0, 0, 0];
  if (angle === -quarter || angle === 3 * quarter) return [0, -1, 1, 0, 0, 0];
  const { x, y } = polar(radians);
  return matrix(x, y, -y, x, 0, 0);
}

export function scale(x: number, y = x): Matrix {
  return matrix(x, 0, 0, y, 0, 0);
}

/** Apply the right operand first. */
export function multiply(left: Matrix, right: Matrix): Matrix {
  const [a, b, c, d, e, f] = matrix(...left);
  const [g, h, i, j, k, l] = matrix(...right);
  return matrix(
    a * g + c * h,
    b * g + d * h,
    a * i + c * j,
    b * i + d * j,
    a * k + c * l + e,
    b * k + d * l + f,
  );
}

export function inverse(input: Matrix): Matrix {
  const [a, b, c, d, e, f] = matrix(...input);
  // Normalize each column independently. This keeps very small and very
  // large (even nonuniform) scales away from determinant under/overflow.
  const x = Math.max(Math.abs(a), Math.abs(b)),
    y = Math.max(Math.abs(c), Math.abs(d));
  if (!x || !y) invalid("Singular matrix");
  const det = (a / x) * (d / y) - (b / x) * (c / y);
  if (!det) invalid("Singular matrix");
  const A = d / y / det / x,
    B = -(b / x) / det / y,
    C = -(c / y) / det / x,
    D = a / x / det / y;
  return matrix(A, B, C, D, -A * e - C * f, -B * e - D * f);
}

export function transformVector(vector: Vector, input: Matrix): Vector {
  const [a, b, c, d] = matrix(...input);
  const x = finite(vector.x),
    y = finite(vector.y);
  return point(a * x + c * y, b * x + d * y);
}

export function localToCanvas(p: Point, input: Matrix): Point {
  const v = transformVector(p, input);
  return point(v.x + input[4], v.y + input[5]);
}

export function canvasToLocal(p: Point, input: Matrix): Point {
  return localToCanvas(p, inverse(input));
}

export function transformPathPoint(p: PathPoint, input: Matrix): PathPoint {
  checkAnchor(p);
  const incoming = transformVector(point(p.inDx ?? 0, p.inDy ?? 0), input);
  const outgoing = transformVector(point(p.outDx ?? 0, p.outDy ?? 0), input);
  return {
    ...localToCanvas(p, input),
    inDx: incoming.x,
    inDy: incoming.y,
    outDx: outgoing.x,
    outDy: outgoing.y,
  };
}
