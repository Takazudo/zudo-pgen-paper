import type { Box, Point } from "../types.js";
import {
  add,
  distance,
  finite,
  invalid,
  normal,
  normalize,
  pairBudget,
  point,
  subtract,
  type Contour,
} from "./core.js";
import { checkBox, upperEdge } from "./bounds.js";
import { units } from "./curves.js";
import { defaultTolerance, flattenPath } from "./measure.js";

type Interval = readonly [number, number];

/** Parameters in [0,1] inside a closed rectangle, including a single contact.
 * Distinct boundaries can round to the same parameter. Use clipPath for coordinates. */
export function segmentInterval(a: Point, b: Point, box: Box): Interval | null {
  checkBox(box);
  const dx = finite(finite(b.x) - finite(a.x)),
    dy = finite(finite(b.y) - finite(a.y));
  let start = 0,
    end = 1;
  for (const axis of ["x", "y"] as const) {
    const low = box[axis],
      extent = axis === "x" ? box.width : box.height;
    const high = upperEdge(low, extent);
    const v = axis === "x" ? dx : dy;
    if ((a[axis] < low && b[axis] < low) || (a[axis] > high && b[axis] > high))
      return null;
    if (!v) continue;
    // If subtraction loses a short final span, measure it from b.
    function parameter(edge: number) {
      const t = (edge - a[axis]) / v;
      return t === 1 && edge !== b[axis] ? 1 - (b[axis] - edge) / v : t;
    }
    const t = parameter(low),
      u = parameter(high);
    start = Math.max(start, Math.min(t, u));
    end = Math.min(end, Math.max(t, u));
    if (start > end) return null;
  }
  // Rounded axis intervals may appear to touch at a corner even when
  // their coordinate ranges on the segment are disjoint.
  if (start === end && !clippedSegment(a, b, box)) return null;
  return [finite(start), finite(end)];
}

type Span = readonly [Point, Point];

// Interpolate the unconstrained coordinate at an exact rectangle edge.
// Integer weights in units of 2^-1074 keep even tiny differences when
// translating by a distant endpoint, including cuts in the segment middle.
function crossing(a: Point, b: Point, axis: "x" | "y", edge: number): Point {
  const other = axis === "x" ? "y" : "x";
  let value = a[other];
  if (value !== b[other]) {
    const [lo, hi] = a[axis] < b[axis] ? [a, b] : [b, a];
    const cut = units(edge),
      left = cut - units(lo[axis]),
      right = units(hi[axis]) - cut;
    const numerator = units(lo[other]) * right + units(hi[other]) * left;
    value = roundCoordinate(numerator, left + right);
  }
  return axis === "x" ? point(edge, value) : point(value, edge);
}

// Round the rational coordinate once to a 53-bit significand, ties to even.
// A subnormal uses the same minimum unit and needs no extra shift.
function roundCoordinate(numerator: bigint, denominator: bigint): number {
  const magnitude = numerator < 0n ? -numerator : numerator;
  const shift = Math.max(0, (magnitude / denominator).toString(2).length - 53);
  const step = denominator << BigInt(shift);
  let mantissa = magnitude / step;
  const twice = 2n * (magnitude % step);
  if (twice > step || (twice === step && mantissa % 2n === 1n)) mantissa++;
  return (numerator < 0n ? -1 : 1) * Number(mantissa) * 2 ** (shift - 1074);
}

// Clip in coordinates. Resolve each crossing against the original line,
// so a rounded first cut cannot change the slope of the second.
function clippedSegment(a: Point, b: Point, box: Box): Span | null {
  let start = a,
    end = b;
  for (const axis of ["x", "y"] as const) {
    const low = box[axis],
      high = upperEdge(low, axis === "x" ? box.width : box.height);
    const from = start[axis],
      to = end[axis];
    if ((from < low && to < low) || (from > high && to > high)) return null;
    if (from < low || from > high)
      start = crossing(a, b, axis, from < low ? low : high);
    if (to < low || to > high)
      end = crossing(a, b, axis, to < low ? low : high);
  }
  return [start, end];
}

function visible(
  a: Point,
  b: Point,
  frame: Box,
  exclude: readonly Box[],
  spend: (count: number) => void,
): Span[] {
  const inside = clippedSegment(a, b, frame);
  if (!inside) return [];
  spend(exclude.length);
  // Both coordinates are monotone along a segment. Break ties on the
  // other axis when the first cannot distinguish two nearby boundaries.
  const order = (p: Point, q: Point) =>
    (a.x <= b.x ? p.x - q.x : q.x - p.x) ||
    (a.y <= b.y ? p.y - q.y : q.y - p.y);
  const cuts = exclude
    .map((box) => clippedSegment(a, b, box))
    .filter((hit) => hit !== null)
    .sort((x, y) => order(x[0], y[0]));
  const spans: Span[] = [];
  let [start, end] = inside;
  for (const [enter, leave] of cuts) {
    if (order(enter, end) >= 0) break;
    if (order(leave, start) <= 0) continue;
    if (order(enter, start) > 0) spans.push([start, enter]);
    start = leave;
  }
  if (order(start, end) < 0) spans.push([start, end]);
  return spans;
}

/**
 * Clip the path centerline, optionally cutting out obstacle rectangles.
 * Open fragments stay separate. Inset the frame and expand obstacles first
 * for stroke clearance. Each segment reaching the frame spends one
 * comparison per exclusion, up to 2,000,000 per call.
 */
export function clipPath(
  path: Contour,
  frame: Box,
  exclude: readonly Box[] = [],
  tolerance = defaultTolerance,
): Contour[] {
  checkBox(frame);
  for (const box of exclude) checkBox(box);
  const line = flattenPath(path, tolerance);
  const spend = pairBudget();
  const pieces: Point[][] = [];
  let active: Point[] = [];
  function finish() {
    if (active.length > 1) pieces.push(active);
    active = [];
  }
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!,
      b = line[i]!;
    const spans = visible(a, b, frame, exclude, spend);
    if (!spans.length) finish();
    for (const [start, end] of spans) {
      // Untouched endpoints retain their identity across adjacent segments.
      if (start !== a) finish();
      if (!active.length) active.push(start);
      active.push(end);
      if (end !== b) finish();
    }
  }
  finish();
  if (path.closed && pieces.length) {
    const first = pieces[0]!,
      last = pieces[pieces.length - 1]!;
    if (distance(first[0]!, last[last.length - 1]!) === 0) {
      if (pieces.length === 1)
        return [{ points: first.slice(0, -1), closed: true }];
      pieces[0] = last.slice(0, -1).concat(first);
      pieces.pop();
    }
  }
  return pieces.map((points) => ({ points, closed: false }));
}

/**
 * Signed offset along (-dy,dx) of the traversal, with butt ends and bounded
 * miters. Sharp turns bevel. The parallel polyline can self-intersect.
 */
export function offsetPath(
  path: Contour,
  offset: number,
  tolerance = defaultTolerance,
  miterLimit = 4,
): Contour {
  finite(offset);
  if (finite(miterLimit) < 1) invalid("Expected miter limit of at least 1");
  const line = flattenPath(path, tolerance);
  if (path.closed && line.length > 1) line.pop();
  if (!offset || line.length < 2) return { points: line, closed: path.closed };
  const normals = line
    .slice(0, path.closed ? line.length : -1)
    .map((p, i) =>
      normal(normalize(subtract(line[(i + 1) % line.length]!, p))),
    );
  const points: Point[] = [];
  for (let i = 0; i < line.length; i++) {
    const p = line[i]!,
      before = normals[i - 1] ?? normals[normals.length - 1]!,
      after = normals[i] ?? before;
    if (!path.closed && (i === 0 || i === line.length - 1)) {
      points.push(add(p, after, offset));
      continue;
    }
    const bisector = add(before, after);
    const span = Math.hypot(bisector.x, bisector.y);
    if (span > 0 && span * miterLimit >= 2)
      points.push(add(p, normalize(bisector), finite(offset * (2 / span))));
    else points.push(add(p, before, offset), add(p, after, offset));
  }
  return { points, closed: path.closed };
}
