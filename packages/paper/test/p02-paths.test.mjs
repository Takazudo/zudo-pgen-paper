import test from "node:test";
import assert from "node:assert/strict";
import { PaperError } from "@takazudo/zudo-pgen-paper";
import {
  point as p,
  distance,
  flattenPath,
  pathLength,
  measurePath,
  resamplePath,
  nearestPoint,
  segmentIntersections,
  pathIntersections,
  pathsCollide,
  containsPoint,
  clipPath,
  segmentInterval,
  offsetPath,
} from "../dist/geometry.js";

const near = (x, y, tol = 1e-10) =>
  assert.ok(Math.abs(x - y) <= tol, String(x) + " differs from " + y);
const rejects = (fn, code = "INVALID_INPUT") =>
  assert.throws(fn, (e) => e instanceof PaperError && e.code === code);
const path = (...points) => ({ closed: false, points });
const ring = (...points) => ({ closed: true, points });
const square = ring(p(0, 0), p(10, 0), p(10, 10), p(0, 10));
const hole = ring(p(2, 2), p(8, 2), p(8, 8), p(2, 8));
const reversed = { ...hole, points: hole.points.toReversed() };
const box = { x: 0, y: 0, width: 10, height: 10 };
const arch = path({ x: 0, y: 0, outDy: 100 }, { x: 100, y: 0, inDy: 100 });

test("polyline measure clamps distances, skips repeated anchors and keeps a snapshot", () => {
  const corner = path(p(-3, 0), p(-3, 0), p(0, 0), p(0, 4));
  const m = measurePath(corner);
  corner.points[1].x = 100;
  assert.equal(m.length, 7);
  assert.deepEqual(m.at(-1).point, p(-3, 0));
  assert.deepEqual(m.at(2), {
    point: p(-1, 0),
    tangent: p(1, 0),
    normal: p(0, 1),
  });
  assert.deepEqual(m.at(3), {
    point: p(0, 0),
    tangent: p(0, 1),
    normal: p(-1, 0),
  });
  assert.deepEqual(m.at(8).point, p(0, 4));
  assert.deepEqual(m.nearest(p(1, 2)), {
    point: p(0, 2),
    distance: 1,
    offset: 5,
  });
  assert.deepEqual(resamplePath(path(p(1, 0), p(5, 0)), 3), [
    p(1, 0),
    p(3, 0),
    p(5, 0),
  ]);
  assert.deepEqual(resamplePath(square, 4), square.points);
  assert.equal(pathLength(square), 40);
  assert.deepEqual(flattenPath(square), [...square.points, square.points[0]]);
  assert.deepEqual(nearestPoint(square, p(-1, 5)), {
    point: p(0, 5),
    distance: 1,
    offset: 35,
  });
  rejects(() => m.at(NaN));
  rejects(() => m.nearest({ x: 0, y: Infinity }));
});

test("adaptive lengths and unit tangents approach a known cubic arch", () => {
  const m = measurePath(arch, 0.001);
  near(m.length, 200, 0.001);
  assert.ok(Math.abs(m.length - 200) < Math.abs(pathLength(arch, 0.5) - 200));
  const sample = m.at(m.length / 2);
  near(distance(sample.point, p(50, 75)), 0);
  near(distance(sample.tangent, p(1, 0)), 0);
  near(distance(sample.normal, p(0, 1)), 0);
  assert.deepEqual(m.at(0).tangent, p(0, 1));
  assert.deepEqual(m.at(m.length).tangent, p(0, -1));
  near(m.nearest(p(50, 80)).distance, 5);
  // A zero chord with distinct controls is a loop, not a stationary point.
  const turn = path({ x: 0, y: 0, outDx: 4 }, { x: 0, y: 0, inDx: 4 });
  near(pathLength(turn), 6);
  near(pathLength({ ...turn, closed: true }), 6);
  rejects(() => measurePath(arch, 1e-100), "LIMIT_EXCEEDED");
  rejects(() => resamplePath(arch, 0));
  rejects(() => resamplePath(arch, 1e9), "LIMIT_EXCEEDED");
  rejects(() => flattenPath(arch, 0));
});

test("zero lengths stay finite and preserve the only available point", () => {
  const q = p(-3, 2),
    line = ring(q, q, q);
  assert.deepEqual(flattenPath(line), [q]);
  assert.deepEqual(measurePath(line).at(500), {
    point: q,
    tangent: p(0, 0),
    normal: p(0, 0),
  });
  assert.deepEqual(nearestPoint(line, q), { point: q, offset: 0, distance: 0 });
  assert.deepEqual(resamplePath(line, 2), [q, q]);
  assert.deepEqual(offsetPath(line, 3), ring(q));
  assert.deepEqual(clipPath(line, box), []);
  rejects(() => pathLength(path()));
  rejects(() => pathLength(path(q, { ...q, outDy: Infinity })));
});

test("contacts include crossings, coincident intervals, endpoints and isolated points", () => {
  assert.deepEqual(segmentIntersections(p(-2, 0), p(2, 0), p(0, -2), p(0, 2)), [
    p(0, 0),
  ]);
  assert.deepEqual(segmentIntersections(p(0, 0), p(5, 0), p(4, 0), p(1, 0)), [
    p(4, 0),
    p(1, 0),
  ]);
  assert.deepEqual(segmentIntersections(p(0, 0), p(5, 0), p(5, 0), p(6, 0)), [
    p(5, 0),
  ]);
  assert.deepEqual(segmentIntersections(p(0, 0), p(5, 0), p(3, 0), p(3, 0)), [
    p(3, 0),
  ]);
  assert.deepEqual(
    segmentIntersections(p(0, 0), p(0, 0), p(3, 0), p(3, 0)),
    [],
  );
  assert.deepEqual(pathIntersections(square, path(p(-1, 1), p(1, -1))), [
    p(0, 0),
  ]);
  assert.deepEqual(pathIntersections(path(p(0, 0)), square), [p(0, 0)]);
  assert.deepEqual(pathIntersections(path({ ...p(0, 0), outDx: 5 }), square), [
    p(0, 0),
  ]);
  for (const s of [1e-180, 1e180]) {
    assert.deepEqual(
      segmentIntersections(p(-s, 0), p(s, 0), p(0, -s), p(0, s)),
      [p(0, 0)],
    );
  }
});

test("cubic contacts include tangent roots between subdivision samples", () => {
  const line = path(p(-5, 75), p(105, 75));
  assert.deepEqual(pathIntersections(arch, line), [p(50, 75)]);
  assert.equal(pathsCollide([arch], [line]), true);
  assert.equal(
    pathIntersections(arch, path(p(0, 75.01), p(100, 75.01))).length,
    0,
  );
  assert.equal(pathIntersections(arch, path(p(0, 40), p(100, 40))).length, 2);
  // x(t) = 3t, y(t) = (3t - 1)^2
  const curve = path(
    { x: 0, y: 1, outDx: 1, outDy: -2 },
    { x: 3, y: 4, inDx: -1, inDy: -4 },
  );
  const hits = pathIntersections(path(p(-1, 0), p(4, 0)), curve, 0.5);
  assert.equal(hits.length, 1);
  near(distance(hits[0], p(1, 0)), 0);
  const coincident = path({ x: 0, y: 0, outDx: 4 }, { x: 0, y: 0, inDx: 4 });
  assert.deepEqual(
    pathIntersections(coincident, path(p(1, 0), p(4, 0)))
      .map((v) => v.x)
      .sort(),
    [1, 3],
  );
});

test("compound fills, reversed contours, boundary and nested collisions", () => {
  assert.equal(containsPoint([square, hole], p(5, 5)), false);
  assert.equal(containsPoint([square, reversed], p(5, 5)), false);
  assert.equal(containsPoint([square, hole], p(5, 5), "nonzero"), true);
  assert.equal(containsPoint([square, reversed], p(5, 5), "nonzero"), false);
  assert.equal(containsPoint([square, hole], p(2, 3)), true);
  assert.equal(containsPoint([square, hole], p(1, 5)), true);
  assert.equal(containsPoint([square, hole], p(-1, 5)), false);
  const interior = path(p(3, 4), p(6, 6));
  assert.equal(pathsCollide([square], [interior]), true);
  assert.equal(pathsCollide([square, hole], [interior]), false);
  assert.equal(pathsCollide([square, hole], [interior], 1), true);
  assert.equal(pathsCollide([square], [path(p(12, 5), p(15, 5))], 1.99), false);
  assert.equal(pathsCollide([square], [path(p(12, 5), p(15, 5))], 2), true);
  assert.equal(pathsCollide([square], [path(p(10, 10), p(11, 11))]), true);
  assert.equal(pathsCollide([path(...square.points)], [interior]), false);
  assert.equal(pathsCollide([], []), false);
  rejects(() => pathsCollide([square], [hole], -1));
  rejects(() => containsPoint([square], p(1, 1), "other"));
});

test("rectangular clipping keeps runs separate, handles overlap and joins the closed seam", () => {
  assert.deepEqual(segmentInterval(p(-1, 1), p(1, -1), box), [0.5, 0.5]);
  assert.deepEqual(segmentInterval(p(1, 1), p(1, 1), box), [0, 1]);
  assert.equal(segmentInterval(p(-2, 2), p(-2, 6), box), null);
  assert.deepEqual(clipPath(square, box), [square]);
  const line = path(p(-5, 5), p(15, 5));
  const cuts = [
    { ...box, x: 4, width: 2 },
    { ...box, x: 3, width: 2 },
  ];
  assert.deepEqual(clipPath(line, box, cuts), [
    path(p(0, 5), p(3, 5)),
    path(p(6, 5), p(10, 5)),
  ]);
  assert.deepEqual(clipPath(square, { ...box, width: 5 }), [
    path(p(5, 10), p(0, 10), p(0, 0), p(5, 0)),
  ]);
  assert.deepEqual(clipPath(path(p(2, 5), p(20, 5), p(2, 5)), box), [
    path(p(2, 5), p(10, 5)),
    path(p(10, 5), p(2, 5)),
  ]);
  assert.deepEqual(clipPath(line, box, [box]), []);
  assert.equal(
    clipPath(arch, { x: 0, y: 0, width: 100, height: 40 }).length,
    2,
  );
  rejects(() => clipPath(line, box, [{ ...box, x: NaN }]));
});

test("signed parallel curves use traversal normals and limit acute miters", () => {
  assert.deepEqual(
    offsetPath(path(p(0, 0), p(2, 0)), 2),
    path(p(0, 2), p(2, 2)),
  );
  const inner = offsetPath(square, 2);
  for (const [i, q] of hole.points.entries())
    near(distance(q, inner.points[i]), 0);
  const outer = offsetPath(reversed, 2);
  for (const [i, q] of square.points.toReversed().entries())
    near(distance(q, outer.points[i]), 0);
  const sharp = offsetPath(path(p(0, 0), p(1, 0), p(0.01, 0.001)), 1);
  assert.equal(sharp.points.length, 4);
  assert.ok(sharp.points.every((q) => Math.hypot(q.x, q.y) < 3));
  rejects(() => offsetPath(square, Infinity));
  rejects(() => offsetPath(square, 1, 0.01, 0.5));
});

test("cubic endpoint contacts survive floating-point root rounding", () => {
  const q = p(97.2, 27);
  assert.deepEqual(pathIntersections(arch, path(q, p(97.2, 28))), [q]);
  assert.deepEqual(pathIntersections(arch, path(q)), [q]);
  assert.deepEqual(
    pathIntersections(arch, path(p(97.2, 27.000001), p(97.2, 28))),
    [],
  );
  assert.deepEqual(pathIntersections(arch, path(p(97.2, 27.000001))), []);
});

test("near-tangent terminal contact is checked on both axes", () => {
  const t = 0.999;
  const q = p(300 * t * t * (1 - t) + 100 * t * t * t, 300 * t * (1 - t));
  assert.deepEqual(pathIntersections(arch, path(q, p(q.x, q.y + 1))), [q]);
});
