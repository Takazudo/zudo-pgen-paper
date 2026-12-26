import assert from "node:assert/strict";
import test from "node:test";
import {
  boundsOverlap,
  clipPath,
  createDrawing,
  measurePath,
  pathBounds,
  pathIntersections,
  pathsCollide,
  point as p,
  segmentInterval,
} from "@takazudo/zudo-pgen-paper";

function open(...points) {
  return createDrawing([
    {
      type: "path",
      closed: false,
      points,
      ink: "#000000",
      fill: null,
      stroke: 1,
    },
  ]).commands[0];
}

test("decimal extents keep edge contacts without accepting a larger gap", () => {
  const path = open(p(0.2, 0.2), p(0.9, 0.2), p(0.9, 0.9), p(0.2, 0.9));
  const box = pathBounds(path);
  const corner = { x: 0.9, y: 0.9, width: 0, height: 0 };
  assert.equal(boundsOverlap(corner, box), true);
  assert.equal(
    boundsOverlap(box, { ...corner, x: 0.9 + Number.EPSILON }),
    false,
  );
  assert.deepEqual(segmentInterval(p(0.9, 0.9), p(0.9, 0.2), box), [0, 1]);
  assert.deepEqual(segmentInterval(p(0.9, 0.9), p(1, 0.9), box), [0, 0]);
  assert.deepEqual(
    clipPath(path, box)[0].points,
    path.points.map(({ x, y }) => p(x, y)),
  );
});

test("a flat cubic's sampled tangent follows traversal at the returned point", () => {
  const m = measurePath(
    open({ x: 0, y: 0, outDx: -0.004 }, { x: 100, y: 0, inDx: -100 }),
  );
  assert.deepEqual(m.at(0).tangent, p(-1, 0));
  for (const s of [0.1, 1, 30, 100]) {
    const sample = m.at(s);
    assert.ok(Math.abs(sample.point.x - s) < 1e-12);
    assert.deepEqual(sample.tangent, p(1, 0));
    assert.deepEqual(sample.normal, p(0, 1));
  }
  const cusp = measurePath(
    open({ x: 0, y: 0, outDx: 0.004 }, { x: 0, y: 0, inDx: 0.004 }),
  );
  assert.equal(cusp.length, 0.006);
  assert.deepEqual(cusp.at(cusp.length / 2).tangent, p(-1, 0));
});

test("a short loop meets a stationary v1 path in either argument order", () => {
  const loop = open({ x: 0, y: 0, outDx: 0.004 }, { x: 0, y: 0, inDx: 0.004 });
  for (const x of [0.002, 0.003, 0.004]) {
    const q = p(x, 0),
      dot = open(q, q);
    const hit = x <= 0.003;
    for (const [a, b] of [
      [loop, dot],
      [dot, loop],
    ]) {
      assert.deepEqual(pathIntersections(a, b), hit ? [q] : []);
      assert.equal(pathsCollide([a], [b]), hit);
    }
  }
});

test("large controls preserve true crossings and reject separated endpoints in both directions", () => {
  const baseline = open(p(-1, 0), p(1, 0)),
    high = p(0, 2000000000000001);
  for (const y of [-1, 0, 1]) {
    for (const tall of [
      open({ x: 0, y, outDy: 1e15 }, high),
      open(high, { x: 0, y, inDy: 1e15 }),
    ]) {
      const hits = pathIntersections(tall, baseline, 1e-10);
      assert.equal(hits.length, y <= 0 ? 1 : 0);
      if (hits.length) assert.ok(Math.abs(hits[0].y) <= 1e-10);
      assert.equal(pathsCollide([baseline], [tall], 0, 1e-10), y <= 0);
    }
  }
});
