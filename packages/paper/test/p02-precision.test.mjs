import assert from "node:assert/strict";
import test from "node:test";
import {
  boundsOverlap,
  clipPath,
  controlBounds,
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

test("distance samples retain small offsets on long nonuniform cubics", () => {
  for (const s of [2 ** -500, 1e6, 1e15, 1e18, 2 ** 500]) {
    for (const origin of [0, -s / 4]) {
      for (const sign of [-1, 1]) {
        const m = measurePath(
          open(
            { x: origin, y: 7, outDx: sign * s },
            p(origin + sign * 2 * s, 7),
          ),
        );
        for (const offset of [
          0,
          s / 64,
          s,
          2 * s,
          ...(s >= 100 ? [0.1, 1, 10, 100] : []),
        ]) {
          const sample = m.at(offset);
          assert.deepEqual(sample.point, p(origin + sign * offset, 7));
          assert.deepEqual(sample.tangent, p(sign, 0));
        }
      }
    }
  }

  // The diagonal is a 3-4-5 triangle. The slightly curved path projects
  // onto a single horizontal chord and exercises parameter inversion.
  for (const s of [2 ** 50, 2 ** 100, 2 ** 500]) {
    const diagonal = measurePath(
      open({ x: 0, y: 0, outDx: 3 * s, outDy: 4 * s }, p(6 * s, 8 * s)),
    );
    const almostFlat = measurePath(
      open({ x: 0, y: 0, outDx: s, outDy: 0.001 }, p(2 * s, 0)),
    );
    const origin = 2 ** 50;
    const translated = measurePath(
      open({ x: origin, y: 7, outDx: s, outDy: 0.001 }, p(origin + 2 * s, 7)),
    );
    for (const d of [0.1, 1, 10, 100]) {
      assert.equal(translated.at(d).point.x, origin + d);
      const q = diagonal.at(d).point;
      const error = 8 * Number.EPSILON * d;
      assert.ok(Math.abs(q.x - (3 * d) / 5) <= error);
      assert.ok(Math.abs(q.y - (4 * d) / 5) <= error);
      assert.ok(Math.abs(almostFlat.at(d).point.x - d) <= error);
    }
  }
});

test("axis crossings survive reversal, translation and operand order", () => {
  for (const s of [2 ** -500, 1e6, 1e15, 1e18, 2 ** 500]) {
    for (const [x, y] of [
      [0, 0],
      [17, -s / 4],
    ]) {
      const low = p(x, y - s),
        high = p(x, y + s);
      const start = p(x - 1, y),
        end = p(x + 1, y);
      for (const curve of [
        open({ ...low, outDy: s }, high),
        open(high, { ...low, inDy: s }),
      ]) {
        for (const line of [open(start, end), open(end, start)]) {
          for (const [a, b] of [
            [curve, line],
            [line, curve],
          ]) {
            assert.deepEqual(pathIntersections(a, b, 1e-10), [p(x, y)]);
            assert.equal(pathsCollide([a], [b], 0, 1e-10), true);
          }
        }
      }
    }
  }
});

test("a genuine cubic crossing stays on its finite segment at large scales", () => {
  // With u = 1 - t the signed height is s * (1 - 3u² + u³).
  const u = 1 + 2 * Math.cos((5 * Math.PI) / 9);
  const dx = 0.001;
  const expected = 3 * dx * (1 - u) * u * u;
  const across = open(p(-1, 0), p(1, 0)),
    outside = open(p(-1, 0), p(0, 0));
  for (const s of [1e15, 1e18, 2 ** 500]) {
    for (const curve of [
      open({ x: 0, y: -s, outDx: dx, outDy: s }, p(0, s)),
      open(p(0, s), { x: 0, y: -s, inDx: dx, inDy: s }),
    ]) {
      const hits = pathIntersections(curve, across);
      assert.equal(hits.length, 1);
      assert.ok(Math.abs(hits[0].x - expected) < 1e-17);
      assert.ok(Math.abs(hits[0].y) <= 0.01);
      assert.deepEqual(pathIntersections(curve, outside), []);
    }
  }
});

test("exact upper edges exclude outside points after large cancellation", () => {
  for (const s of [2 ** -500, 1e16, 2 ** 100, 2 ** 500]) {
    for (const edge of [0, -s / 4]) {
      for (const swap of [false, true]) {
        const pos = (x, y) => (swap ? p(y, x) : p(x, y));
        const frame = {
          ...pos(edge - s, 0),
          width: swap ? 4 : s,
          height: swap ? s : 4,
        };
        const gap = s === 1e16 ? 1 : s * 2 ** -54;
        for (const x of [edge, edge + gap]) {
          const a = pos(x, 1),
            b = pos(x, 3),
            path = open(a, b);
          const inside = x === edge;
          assert.equal(boundsOverlap(frame, pathBounds(path)), inside);
          assert.equal(boundsOverlap(pathBounds(path), frame), inside);
          assert.deepEqual(
            segmentInterval(a, b, frame),
            inside ? [0, 1] : null,
          );
          assert.deepEqual(
            segmentInterval(b, a, frame),
            inside ? [0, 1] : null,
          );
          assert.equal(clipPath(path, frame).length, inside ? 1 : 0);
        }
      }
    }
  }
  // The true maximum must also survive conversion into origin + extent.
  const path = open(p(-1e16, 1), p(1, 1), p(1, 3));
  assert.equal(controlBounds(path.points).width, 1e16);
  assert.equal(pathBounds(path).width, 1e16 + 2);
  assert.equal(
    boundsOverlap(
      { x: 1e16, y: 0, width: 1, height: 2 },
      { x: 1e16 + 2, y: 0, width: 0, height: 0 },
    ),
    false,
  );
  assert.deepEqual(
    clipPath(path, pathBounds(path))[0].points,
    path.points.map(({ x, y }) => p(x, y)),
  );
});

test("short diagonals across long chords have exactly one contact", () => {
  for (const s of [1e6, 1e15, 1e18, 2 ** 500]) {
    for (const [x, y] of [
      [1, 1],
      [3, 4],
      [-4, 3],
    ]) {
      const a = p(-x * s, -y * s),
        b = p(x * s, y * s);
      const line = open(p(-y, x), p(y, -x));
      for (const curve of [
        open({ ...a, outDx: x * s, outDy: y * s }, b),
        open(b, { ...a, inDx: x * s, inDy: y * s }),
      ]) {
        assert.deepEqual(pathIntersections(curve, line, 1e-10), [p(0, 0)]);
        assert.equal(pathsCollide([line], [curve], 0, 1e-10), true);
        assert.deepEqual(
          pathIntersections(curve, open(p(-y, x), p(-2 * y, 2 * x)), 1e-10),
          [],
        );
      }
    }
  }
});

function clipBothWays(from, to, frame, cuts, expected) {
  const fragments = (pairs) =>
    pairs.map((points) => ({ points, closed: false }));
  assert.deepEqual(clipPath(open(from, to), frame, cuts), fragments(expected));
  assert.deepEqual(
    clipPath(open(to, from), frame, cuts),
    fragments(expected.toReversed().map((pair) => pair.toReversed())),
  );
}

test("clipping recovers a narrow span and the exact endpoint of a wide frame", () => {
  const narrow = { x: 0, y: 0, width: 1, height: 4 };
  const at = (x) => p(x, 1);
  assert.deepEqual(segmentInterval(at(-1e16), at(1), narrow), [1 - 1e-16, 1]);
  for (const far of [2 ** 52, 2 ** 53, 1e16, 2 ** 54, 2 ** 100, 2 ** 960]) {
    const a = at(-far),
      b = at(1);
    const large = { ...narrow, x: -far, width: far };
    clipBothWays(a, b, narrow, [], [[at(0), b]]);
    clipBothWays(a, b, large, [], [[a, at(0)]]);
    clipBothWays(
      a,
      b,
      narrow,
      [{ ...narrow, x: 0.25, width: 0.5 }],
      [
        [at(0), at(0.25)],
        [at(0.75), b],
      ],
    );
    clipBothWays(
      a,
      b,
      large,
      [{ ...narrow, x: -0.5, width: 0.25 }],
      [
        [a, at(-0.5)],
        [at(-0.25), at(0)],
      ],
    );
    assert.equal(segmentInterval(a, at(-1), narrow), null);
    assert.equal(segmentInterval(at(-1), a, narrow), null);
  }
});

test("clipping orders overlapping cuts on both axes even when all parameters round to one half", () => {
  for (const unit of [
    Number.MIN_VALUE,
    2 ** -960,
    2 ** -100,
    1,
    2 ** 200,
    2 ** 800,
  ]) {
    const far = 2 ** 960;
    for (const slope of [-2, 2]) {
      const at = (x) => p(x, slope * x);
      const frame = {
        x: 0,
        y: slope > 0 ? 0 : -16 * unit,
        width: 8 * unit,
        height: 16 * unit,
      };
      const corner = {
        ...frame,
        width: unit,
        y: (slope > 0 ? 4 : -8) * unit,
        height: 4 * unit,
      };
      assert.equal(segmentInterval(at(-far), at(far), corner), null);
      clipBothWays(at(-far), at(far), corner, [], []);
      const xCut = { ...frame, x: 2 * unit, width: 2 * unit };
      const yCut = {
        ...frame,
        y: (slope > 0 ? 6 : -12) * unit,
        height: 6 * unit,
      };
      const expected = [
        [at(0), at(2 * unit)],
        [at(6 * unit), at(8 * unit)],
      ];
      for (const cuts of [
        [xCut, yCut],
        [yCut, xCut],
      ]) {
        clipBothWays(at(-far), at(far), frame, cuts, expected);
      }
    }
  }
});

test("adjacent clipped segments only join across a retained vertex", () => {
  const frame = { x: 0, y: 0, width: 1, height: 4 };
  const a = p(-1e18, 1),
    b = p(1, 1),
    c = p(1, 3),
    d = p(-1e18, 3);
  assert.deepEqual(clipPath(open(a, b, c, d), frame), [
    { points: [p(0, 1), b, c, p(0, 3)], closed: false },
  ]);
  assert.deepEqual(clipPath(open(b, a, d, c), frame), [
    { points: [b, p(0, 1)], closed: false },
    { points: [p(0, 3), c], closed: false },
  ]);
});
