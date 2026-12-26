import type { Point } from "../types.js";
import {
  distance,
  finite,
  invalid,
  mix,
  normalize,
  pairBudget,
  point,
  subtract,
  type Contour,
} from "./core.js";
import {
  bisect,
  cubicAt,
  cubicValue,
  determinant,
  extrema,
  isLine,
  segments,
  type Cubic,
} from "./curves.js";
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

// The shorter segment may disappear entirely when translated by an
// endpoint of a much longer diagonal. For close candidates on a diagonal,
// compute both signs exactly and scale their magnitudes together. A common
// shift preserves the ratio without converting an oversized integer to Infinity.
function sides(a: Point, b: Point, c: Point, d: Point): [number, number] {
  const signed = signedDistance(a, b),
    u = signed(c),
    v = signed(d);
  const scale = Math.min(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  if (
    !scale ||
    (u > 0 && v > 0) ||
    (u < 0 && v < 0) ||
    Math.min(Math.abs(u), Math.abs(v)) > scale
  )
    return [u, v];
  const x = determinant(a, b, c),
    y = determinant(a, b, d);
  const shift = BigInt(
    Math.max(0, x.toString(2).length - 1023, y.toString(2).length - 1023),
  );
  const scaled = (n: bigint) =>
    n === 0n ? 0 : (n < 0n ? -1 : 1) * Number((n < 0n ? -n : n) >> shift || 1n);
  return [scaled(x), scaled(y)];
}

/** Closed segments. A collinear overlap contributes its two distinct ends. */
export function segmentIntersections(
  a: Point,
  b: Point,
  c: Point,
  d: Point,
): Point[] {
  const [u, v] = sides(c, d, a, b),
    [w, z] = sides(a, b, c, d);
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
  // Interpolate each coordinate on the segment with the smaller span.
  // In particular a horizontal or vertical constraint is then exact.
  function coordinate(axis: "x" | "y") {
    return Math.abs(b[axis] - a[axis]) <= Math.abs(d[axis] - c[axis])
      ? interpolate(a[axis], b[axis], u, v)
      : interpolate(c[axis], d[axis], w, z);
  }
  return [point(coordinate("x"), coordinate("y"))];
}

function interpolate(a: number, b: number, u: number, v: number): number {
  // Opposite signs. Start from the closer endpoint so the smaller weight
  // survives even when the larger one rounds to one.
  if (Math.abs(u) > Math.abs(v)) return interpolate(b, a, v, u);
  const ratio = Math.abs(u / v);
  return mix(a, b, ratio / (1 + ratio));
}

/** Solve scalar Bernstein zeros on monotone intervals, including double roots. */
function roots(
  a: number,
  b: number,
  c: number,
  d: number,
  tolerance: number,
): { t: number; crossing: boolean }[] {
  // A Bézier stays within its control hull, regardless of its dynamic range.
  if (Math.min(a, b, c, d) > 0 || Math.max(a, b, c, d) < 0) return [];
  const evaluate = (t: number) => cubicValue(a, b, c, d, t);
  const knots = [0, ...extrema(a, b, c, d).sort((x, y) => x - y), 1];
  const result: { t: number; crossing: boolean }[] = [];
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
    if (value === 0) result.push({ t: start, crossing: false });
    else if (
      end !== undefined &&
      values[i + 1] !== 0 &&
      Math.sign(value) !== Math.sign(values[i + 1]!)
    ) {
      result.push({ t: bisect(start, end, evaluate), crossing: true });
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
): { hit: Point; crossing: boolean }[] {
  if (Math.abs(h3) < Math.abs(h0)) {
    curve = [curve[3], curve[2], curve[1], curve[0]];
    [h0, h1, h2, h3] = [h3, h2, h1, h0];
  }
  return roots(h0, h1, h2, h3, tolerance).map(({ t, crossing }) => ({
    hit: cubicAt(curve, t),
    crossing,
  }));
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
  if (isLine(curve))
    return segmentIntersections(curve[0], curve[3], q, q).length > 0;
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
    if (
      hits.some(({ hit, crossing }) =>
        sameLocation(
          curve,
          crossing ? { ...hit, [axis]: q[axis] } : hit,
          q,
          tolerance,
        ),
      )
    )
      return true;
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
  if (isLine(curve)) return segmentIntersections(p, q, a, b);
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
    .map(({ hit, crossing }) => {
      // Opposite signs prove a crossing. Evaluating the nearest representable
      // t can miss the supporting line by more than the requested tolerance.
      // Recover the constrained coordinate from the line, without clamping
      // the free coordinate to the finite segment or moving tangent candidates.
      if (crossing && Math.abs(signed(hit)) > tolerance) {
        const other = axis === "x" ? "y" : "x";
        const t = (hit[axis] - a[axis]) / (b[axis] - a[axis]);
        if (t >= 0 && t <= 1)
          hit = { ...hit, [other]: mix(a[other], b[other], t) };
      }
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
