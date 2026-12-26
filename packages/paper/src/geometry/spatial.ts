import type { Point } from "../types.js";
import {
  distance,
  finite,
  invalid,
  mix,
  mixPoint,
  normalize,
  pairBudget,
  point,
  subtract,
  type Contour,
} from "./core.js";
import { cubicAt, extrema, segments, type Cubic } from "./curves.js";
import { closest, defaultTolerance, flattenPath } from "./measure.js";

export type FillRule = "evenodd" | "nonzero";

function insideSpan(a: Point, b: Point, p: Point): boolean {
  return (
    p.x >= Math.min(a.x, b.x) &&
    p.x <= Math.max(a.x, b.x) &&
    p.y >= Math.min(a.y, b.y) &&
    p.y <= Math.max(a.y, b.y)
  );
}

function signedDistance(a: Point, b: Point, tolerance = Number.MAX_VALUE) {
  const v = normalize(subtract(b, a));
  return (p: Point) => {
    const u = v.x * finite(p.y - a.y),
      w = v.y * finite(p.x - a.x);
    // Suppress cancellation noise for collinear points, relative to the
    // products rather than a fixed threshold in drawing units.
    return Math.abs(u - w) <=
      Math.min(
        tolerance,
        8 * Number.EPSILON * Math.max(Math.abs(u), Math.abs(w)),
      )
      ? 0
      : finite(u - w);
  };
}

function unique(points: Iterable<Point>): Point[] {
  const seen = new Set<string>();
  const result: Point[] = [];
  for (const p of points) {
    const key = p.x + "," + p.y;
    if (!seen.has(key)) result.push(p);
    seen.add(key);
  }
  return result;
}

/** Closed segments. A collinear overlap contributes its two distinct ends. */
export function segmentIntersections(
  a: Point,
  b: Point,
  c: Point,
  d: Point,
): Point[] {
  const ab = signedDistance(a, b),
    cd = signedDistance(c, d);
  const u = cd(a),
    v = cd(b),
    w = ab(c),
    z = ab(d);
  if (
    (u > 0 && v > 0) ||
    (u < 0 && v < 0) ||
    (w > 0 && z > 0) ||
    (w < 0 && z < 0)
  )
    return [];
  if (!u || !v || !w || !z) {
    const hits: Point[] = [];
    if (!u && insideSpan(c, d, a)) hits.push(point(a.x, a.y));
    if (!v && insideSpan(c, d, b)) hits.push(point(b.x, b.y));
    if (!w && insideSpan(a, b, c)) hits.push(point(c.x, c.y));
    if (!z && insideSpan(a, b, d)) hits.push(point(d.x, d.y));
    return unique(hits);
  }
  const scale = Math.max(Math.abs(u), Math.abs(v));
  return [mixPoint(a, b, u / scale / (u / scale - v / scale))];
}

/** Solve scalar Bernstein zeros on monotone intervals, including double roots. */
function roots(
  a: number,
  b: number,
  c: number,
  d: number,
  tolerance: number,
): number[] {
  // A Bézier stays within its control hull, regardless of its dynamic range.
  if (Math.min(a, b, c, d) > 0 || Math.max(a, b, c, d) < 0) return [];
  const evaluate = (t: number) => {
    const ab = mix(a, b, t),
      bc = mix(b, c, t),
      cd = mix(c, d, t);
    return mix(mix(ab, bc, t), mix(bc, cd, t), t);
  };
  const knots = [0, ...extrema(a, b, c, d).sort((x, y) => x - y), 1];
  const result: number[] = [];
  const values = knots.map((t) => {
    const value = evaluate(t);
    // Endpoints are supplied exactly. Only interior extrema can need
    // a rounding allowance to recover a double root. Weight the controls
    // by their local contribution and respect the caller's tolerance.
    if (t === 0 || t === 1) return value;
    const u = 1 - t;
    const error = 16 * Number.EPSILON;
    const bound =
      error * Math.abs(a) * u * u * u +
      3 * error * Math.abs(b) * u * u * t +
      3 * error * Math.abs(c) * u * t * t +
      error * Math.abs(d) * t * t * t;
    return Math.abs(value) <= Math.min(bound, tolerance) ? 0 : value;
  });
  for (let i = 0; i < knots.length; i++) {
    const start = knots[i]!,
      end = knots[i + 1],
      value = values[i]!;
    if (value === 0) result.push(start);
    else if (
      end !== undefined &&
      values[i + 1] !== 0 &&
      Math.sign(value) !== Math.sign(values[i + 1]!)
    ) {
      let lo = start,
        hi = end;
      // Retain relative precision for roots very close to the start.
      for (let k = 0; k < 108; k++) {
        const mid = (lo + hi) / 2;
        if (mid === lo || mid === hi) break;
        const v = evaluate(mid);
        if (v === 0) {
          lo = hi = mid;
          break;
        }
        if (Math.sign(v) === Math.sign(value)) lo = mid;
        else hi = mid;
      }
      result.push((lo + hi) / 2);
    }
  }
  return result;
}

// Solve from the endpoint closer to the target. Keeping a small parameter
// instead of forming 1 - t preserves hits near the far end of a long curve.
function rootPoints(
  curve: Cubic,
  h0: number,
  h1: number,
  h2: number,
  h3: number,
  tolerance: number,
): Point[] {
  if (Math.abs(h3) < Math.abs(h0)) {
    const reversed: Cubic = [curve[3], curve[2], curve[1], curve[0]];
    return roots(h3, h2, h1, h0, tolerance).map((t) => cubicAt(reversed, t));
  }
  return roots(h0, h1, h2, h3, tolerance).map((t) => cubicAt(curve, t));
}

// Bisection can leave a true endpoint contact a few ulps outside the span.
// Cap the local rounding allowance by the requested spatial tolerance.
function sameLocation(
  curve: Cubic,
  hit: Point,
  q: Point,
  tolerance: number,
  epsilon = 32 * Number.EPSILON,
): boolean {
  return (
    distance(hit, q) <= tolerance &&
    (["x", "y"] as const).every((axis) => {
      const scale = Math.max(...curve.map((p) => Math.abs(p[axis] - q[axis])));
      return (
        Math.abs(hit[axis] - q[axis]) <=
        epsilon * finite(scale) + 2 * Number.EPSILON * Math.abs(q[axis])
      );
    })
  );
}

function pointOnCurve(curve: Cubic, q: Point, tolerance: number): boolean {
  for (const axis of ["x", "y"] as const) {
    const [a, b, c, d] = curve;
    const hits = rootPoints(
      curve,
      a[axis] - q[axis],
      b[axis] - q[axis],
      c[axis] - q[axis],
      d[axis] - q[axis],
      tolerance,
    );
    if (hits.some((hit) => sameLocation(curve, hit, q, tolerance))) return true;
  }
  return false;
}

function curveHits(
  curve: Cubic,
  a: Point,
  b: Point,
  tolerance: number,
): Point[] {
  const [p, c1, c2, q] = curve;
  if (p.x === c1.x && p.y === c1.y && q.x === c2.x && q.y === c2.y)
    return segmentIntersections(p, q, a, b);
  const signed = signedDistance(a, b, tolerance);
  const h0 = signed(p),
    h1 = signed(c1),
    h2 = signed(c2),
    h3 = signed(q);
  const axis = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y) ? "x" : "y";
  if (!h0 && !h1 && !h2 && !h3) {
    // A continuous collinear cubic visits its entire projected range.
    const knots = extrema(p[axis], c1[axis], c2[axis], q[axis]);
    const range = [p, q, ...knots.map((t) => cubicAt(curve, t))].sort(
      (s, t) => s[axis] - t[axis],
    );
    return segmentIntersections(range[0]!, range[range.length - 1]!, a, b);
  }
  return rootPoints(curve, h0, h1, h2, h3, tolerance)
    .map((hit) => {
      // Near a tangent a small error in signed distance can amplify into
      // a larger parameter error. Verify a nearby endpoint on both axes.
      for (const end of [a, b]) {
        if (
          sameLocation(curve, hit, end, tolerance) ||
          (sameLocation(
            curve,
            hit,
            end,
            tolerance,
            Math.sqrt(Number.EPSILON),
          ) &&
            pointOnCurve(curve, end, tolerance))
        )
          return point(end.x, end.y);
      }
      return hit;
    })
    .filter(
      (hit) =>
        Math.abs(signed(hit)) <= tolerance &&
        hit[axis] >= Math.min(a[axis], b[axis]) &&
        hit[axis] <= Math.max(a[axis], b[axis]),
    );
}

interface Boundary {
  path: Contour;
  line: Point[];
  curved: boolean;
}

function boundary(path: Contour, tolerance: number): Boundary {
  const line = flattenPath(path, tolerance);
  const curved = path.points.some((p, i) => {
    const incoming = path.closed || i > 0;
    const outgoing = path.closed || i < path.points.length - 1;
    return (
      (incoming && (p.inDx || p.inDy)) || (outgoing && (p.outDx || p.outDy))
    );
  });
  return { path, line, curved };
}

function* crossings(
  a: Boundary,
  b: Boundary,
  spend: (count: number) => void,
  tolerance: number,
): Generator<Point> {
  // Iterate a singleton directly, even if it has unused relative handles.
  if (a.line.length === 1 || b.line.length === 1) {
    if (a.line.length === 1) [a, b] = [b, a];
    const q = b.line[0]!;
    if (a.curved && a.path.points.length > 1) {
      spend(a.path.points.length);
      for (const curve of segments(a.path)) {
        if (pointOnCurve(curve, q, tolerance)) {
          yield q;
          return;
        }
      }
      return;
    }
    spend(a.line.length);
    for (let i = 0; i < a.line.length; i++) {
      const start = a.line[i]!,
        end = a.line[i + 1] ?? start;
      if (segmentIntersections(start, end, q, q).length) {
        yield q;
        return;
      }
    }
    return;
  }

  // Preserve the original cubic against a straight segment. For two curves
  // approximate the second boundary, bounding its chord deviation.
  if (!a.curved && b.curved) [a, b] = [b, a];
  for (const curve of segments(a.path)) {
    spend(b.line.length - 1);
    for (let i = 1; i < b.line.length; i++)
      yield* curveHits(curve, b.line[i - 1]!, b.line[i]!, tolerance);
  }
}

/** Centerline intersections. Curve against curve flattens one operand. */
export function pathIntersections(
  a: Contour,
  b: Contour,
  tolerance = defaultTolerance,
): Point[] {
  return unique(
    crossings(
      boundary(a, tolerance),
      boundary(b, tolerance),
      pairBudget(),
      tolerance,
    ),
  );
}

/** Compound fill with boundary included. Open contours close by a straight edge for fill. */
export function containsPoint(
  contours: readonly Contour[],
  query: Point,
  rule: FillRule = "evenodd",
  tolerance = defaultTolerance,
): boolean {
  if (rule !== "evenodd" && rule !== "nonzero") invalid("Unknown fill rule");
  finite(query.x);
  finite(query.y);
  if (finite(tolerance) <= 0) invalid("Expected positive tolerance");
  return inside(
    contours.map((path) => flattenPath(path, tolerance)),
    query,
    rule,
  );
}

function inside(lines: Point[][], query: Point, rule: FillRule): boolean {
  let winding = 0;
  for (const line of lines) {
    for (let i = 0; i < line.length; i++) {
      const a = line[i]!,
        b = line[(i + 1) % line.length]!;
      const side = signedDistance(a, b)(query);
      if (side === 0 && insideSpan(a, b, query)) return true;
      if (a.y <= query.y && b.y > query.y && side > 0) winding++;
      if (a.y > query.y && b.y <= query.y && side < 0) winding--;
    }
  }
  return rule === "evenodd" ? winding % 2 !== 0 : winding !== 0;
}

/** Closed contours are solid with even-odd holes. Open contours are centerlines.
 * Clearance is the combined radius for two round strokes. */
export function pathsCollide(
  left: readonly Contour[],
  right: readonly Contour[],
  clearance = 0,
  tolerance = defaultTolerance,
): boolean {
  if (finite(clearance) < 0) invalid("Expected nonnegative clearance");
  const spend = pairBudget();
  if (finite(tolerance) <= 0) invalid("Expected positive tolerance");
  const aLines = left.map((p) => boundary(p, tolerance)),
    bLines = right.map((p) => boundary(p, tolerance));
  function near(line: Point[], other: Point[]) {
    for (const p of line) {
      spend(other.length);
      for (let i = 0; i < other.length; i++) {
        const a = other[i]!,
          b = other[i + 1] ?? a;
        if (distance(p, closest(a, b, p)) <= clearance) return true;
      }
    }
    return false;
  }
  for (const a of aLines)
    for (const b of bLines) {
      if (!crossings(a, b, spend, tolerance).next().done) return true;
      if (
        a.curved &&
        b.curved &&
        !crossings(b, a, spend, tolerance).next().done
      )
        return true;
      if (clearance && (near(a.line, b.line) || near(b.line, a.line)))
        return true;
    }
  function nested(paths: Boundary[], others: Boundary[]): boolean {
    const rings = others.filter((b) => b.path.closed).map((b) => b.line);
    const cost = rings.reduce((n, r) => n + r.length, 0);
    return (
      cost > 0 &&
      paths.some(({ line }) => {
        spend(cost);
        return inside(rings, line[0]!, "evenodd");
      })
    );
  }
  return nested(aLines, bLines) || nested(bLines, aLines);
}
