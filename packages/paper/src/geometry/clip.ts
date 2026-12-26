import type { Box, Point } from "../types.js";
import {
  add,
  distance,
  finite,
  invalid,
  mixPoint,
  normal,
  normalize,
  pairBudget,
  subtract,
  type Contour,
} from "./core.js";
import { checkBox, upperEdge } from "./bounds.js";
import { defaultTolerance, flattenPath } from "./measure.js";

type Interval = readonly [number, number];

/** Parameters in [0,1] inside a closed rectangle, including a single contact. */
export function segmentInterval(a: Point, b: Point, box: Box): Interval | null {
  checkBox(box);
  const dx = finite(finite(b.x) - finite(a.x)),
    dy = finite(finite(b.y) - finite(a.y));
  let start = 0,
    end = 1;
  for (const axis of ["x", "y"] as const) {
    const low = box[axis],
      extent = axis === "x" ? box.width : box.height;
    const high = Math.max(
      upperEdge(low, extent, a[axis]),
      upperEdge(low, extent, b[axis]),
    );
    const v = axis === "x" ? dx : dy;
    if (!v) {
      if (a[axis] < low || a[axis] > high) return null;
      continue;
    }
    const t = (low - a[axis]) / v,
      u = (high - a[axis]) / v;
    start = Math.max(start, Math.min(t, u));
    end = Math.min(end, Math.max(t, u));
    if (start > end) return null;
  }
  return [finite(start), finite(end)];
}

function visible(
  a: Point,
  b: Point,
  frame: Box,
  exclude: readonly Box[],
  spend: (count: number) => void,
): Interval[] {
  const inside = segmentInterval(a, b, frame);
  if (!inside) return [];
  spend(exclude.length);
  const cuts = exclude
    .map((box) => segmentInterval(a, b, box))
    .filter((hit) => hit !== null)
    .sort((x, y) => x[0] - y[0]);
  const spans: Interval[] = [];
  let [start, end] = inside;
  for (const [enter, leave] of cuts) {
    if (enter >= end) break;
    if (leave <= start) continue;
    if (enter > start) spans.push([start, enter]);
    start = Math.max(start, leave);
  }
  if (start < end) spans.push([start, end]);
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
      if (start > 0) finish();
      if (!active.length) active.push(mixPoint(a, b, start));
      active.push(mixPoint(a, b, end));
      if (end < 1) finish();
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
