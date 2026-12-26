import { PaperError } from "../errors.js";
import type { Box, PathCommand, PathPoint, Point } from "../types.js";

export type Vector = Point;
export type Size = Pick<Box, "width" | "height">;
export type Rectangle = Box;
/** Geometry may have zero extent, unlike a v1 rectangle command. */
export type Bounds = Box;
export type Contour = Pick<PathCommand, "points" | "closed">;

export function invalid(message: string): never {
  throw new PaperError("INVALID_INPUT", message);
}

export function finite(value: number): number {
  if (!Number.isFinite(value)) invalid("Expected a finite geometry value");
  return value === 0 ? 0 : value;
}

export function point(x: number, y: number): Point {
  return { x: finite(x), y: finite(y) };
}

export function checkAnchor(p: PathPoint): void {
  finite(p.x);
  finite(p.y);
  if (p.inDx !== undefined) finite(p.inDx);
  if (p.inDy !== undefined) finite(p.inDy);
  if (p.outDx !== undefined) finite(p.outDx);
  if (p.outDy !== undefined) finite(p.outDy);
}

export function checkPath({ points, closed }: Contour): void {
  if (!points.length || typeof closed !== "boolean")
    invalid("Expected a nonempty contour");
  for (const p of points) checkAnchor(p);
}

/** Linear interpolation and extrapolation in drawing units. */
export function mix(from: number, to: number, t: number): number {
  finite(from);
  finite(to);
  finite(t);
  if (t === 0) return finite(from);
  if (t === 1) return finite(to);
  const delta = to - from;
  // Opposite, very large endpoints may still have a representable midpoint.
  return finite(
    Number.isFinite(delta) ? from + delta * t : from * (1 - t) + to * t,
  );
}

export function mixPoint(from: Point, to: Point, t: number): Point {
  return { x: mix(from.x, to.x, t), y: mix(from.y, to.y, t) };
}

export function add(a: Point, b: Vector, factor = 1): Point {
  finite(factor);
  return point(
    finite(a.x) + finite(b.x) * factor,
    finite(a.y) + finite(b.y) * factor,
  );
}

export function subtract(a: Point, b: Point): Vector {
  return add(a, b, -1);
}

export function distance(a: Point, b: Point): number {
  return finite(
    Math.hypot(finite(b.x) - finite(a.x), finite(b.y) - finite(a.y)),
  );
}

/** A stationary vector has no preferred direction. */
export function normalize(v: Vector): Vector {
  const scale = Math.max(Math.abs(finite(v.x)), Math.abs(finite(v.y)));
  if (!scale) return point(0, 0);
  const x = v.x / scale,
    y = v.y / scale;
  const length = Math.hypot(x, y);
  return point(x / length, y / length);
}

export function normal(v: Vector): Vector {
  return point(-finite(v.y), v.x);
}

export function polar(radians: number, radius = 1): Vector {
  finite(radians);
  finite(radius);
  return point(radius * Math.cos(radians), radius * Math.sin(radians));
}

/** Count spatial pairs per operation, independent of whether they hit. */
export function pairBudget() {
  let remaining = 2_000_000;
  return (cost: number) => {
    remaining -= cost;
    if (remaining < 0)
      throw new PaperError(
        "LIMIT_EXCEEDED",
        "Spatial comparison limit exceeded",
      );
  };
}
