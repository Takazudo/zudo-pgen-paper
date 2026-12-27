import test from "node:test";
import assert from "node:assert/strict";
import { PaperError } from "@takazudo/zudo-pgen-paper";
import { createRandom, createPaperRandom } from "../dist/random.js";
import {
  point as p,
  mix,
  mixPoint,
  distance,
  normalize,
  add,
  subtract,
  polar,
  inverse,
  multiply,
  translate,
  rotate,
  scale,
  transformVector,
  transformPathPoint,
  localToCanvas,
  canvasToLocal,
  controlBounds,
  pathBounds,
  commandBounds,
  cubicAt,
  cubicControls,
  boundsOverlap,
  expandBounds,
} from "../dist/geometry.js";

const rejects = (fn) =>
  assert.throws(
    fn,
    (e) => e instanceof PaperError && e.code === "INVALID_INPUT",
  );
const near = (x, y) =>
  assert.ok(
    Math.abs(x - y) <= 1e-12 * Math.abs(y) + 1e-14,
    String(x) + " differs from " + y,
  );
const box = { x: -4, y: 2, width: 8, height: 6 };

test("fresh deterministic streams distinguish the two zero-seed conventions", () => {
  const words = (r) => Array.from({ length: 4 }, () => r() * 2 ** 32);
  assert.deepEqual(
    words(createRandom(0)),
    [1013904223, 1196435762, 3519870697, 2868466484],
  );
  assert.deepEqual(
    words(createPaperRandom(0)),
    [1065504498, 388194729, 195378932, 3502005699],
  );
  assert.deepEqual(words(createPaperRandom(0)), words(createRandom(31)));
  assert.deepEqual(words(createPaperRandom(37)), words(createRandom(37)));
  assert.equal(createRandom(0xffffffff)() * 2 ** 32, 1012239698);
  for (const seed of [-1, NaN, Infinity, 0.5, 2 ** 32, "1", null]) {
    rejects(() => createPaperRandom(seed));
    rejects(() => createRandom(seed));
  }
});

test("interpolation, vector arithmetic and finite results", () => {
  assert.equal(mix(-2, 4, 2), 10);
  assert.equal(mix(-1e308, 1e308, 0.5), 0);
  assert.deepEqual(mixPoint(p(-1, 4), p(5, 2), 0.5), p(2, 3));
  assert.deepEqual(add(p(3, 5), p(1, 1), -2), p(1, 3));
  assert.deepEqual(subtract(p(2, 1), p(3, 5)), p(-1, -4));
  assert.deepEqual(normalize(p(0, -0)), { x: 0, y: 0 });
  assert.deepEqual(normalize(p(3, 4)), p(0.6, 0.8));
  assert.equal(distance(p(3, 4), p(0, 0)), 5);
  near(polar(Math.PI / 2, 3).y, 3);
  rejects(() => mix(1, Infinity, 0));
  rejects(() => mix(1, 2, NaN));
  rejects(() => distance(p(-1e308, 0), p(1e308, 0)));
});

test("clockwise transforms compose right to left and keep handles relative", () => {
  const m = multiply(
    translate(3, 4),
    multiply(rotate(Math.PI / 2), scale(2, -3)),
  );
  const original = p(2, -1);
  const q = localToCanvas(original, m);
  near(q.x, 0);
  near(q.y, 8);
  near(distance(canvasToLocal(q, m), original), 0);
  const anchor = transformPathPoint({ ...original, inDx: -1, outDy: 2 }, m);
  near(anchor.inDy, -2);
  near(anchor.outDx, 6);
  assert.deepEqual(transformVector(p(2, 3), translate(99, 123)), p(2, 3));
  for (const s of [1e200, 1e-200]) {
    near(inverse(scale(s))[0] * s, 1);
    near(inverse(scale(s, 1 / s))[3] / s, 1);
  }
  rejects(() => inverse([1, 2, 2, 4, 0, 0]));
  rejects(() => inverse(scale(0)));
  rejects(() => transformVector(p(1, 2), [1, 0, 0, 1, 0, NaN]));
  rejects(() => localToCanvas(p(1e308, 0), scale(2)));
});

test("cubic extrema are distinct from layer control bounds and include closing edges", () => {
  const a = { x: -4, y: 2, outDy: 8, inDy: -12 },
    b = { x: 4, y: 2, inDy: 8, outDy: -12 };
  const path = { closed: false, points: [a, b] };
  const [c1, c2] = cubicControls(a, b);
  assert.deepEqual(cubicAt([a, c1, c2, b], 0.5), p(0, 8));
  assert.deepEqual(pathBounds(path), box);
  assert.deepEqual(controlBounds(path.points), {
    x: -4,
    y: -10,
    width: 8,
    height: 20,
  });
  assert.deepEqual(pathBounds({ ...path, closed: true }), {
    x: -4,
    y: -7,
    width: 8,
    height: 15,
  });
  const stroked = { x: -5, y: 1, width: 10, height: 8 };
  assert.deepEqual(pathBounds(path, 2), stroked);
  for (const command of [
    { ...path, type: "path" },
    { type: "ellipse", box },
    { type: "rect", box, radius: 3 },
  ]) {
    assert.deepEqual(commandBounds({ ...command, stroke: 2 }), box);
    assert.deepEqual(commandBounds({ ...command, stroke: 2 }, true), stroked);
  }
  for (const s of [1e180, 1e-180]) {
    const curve = {
      closed: false,
      points: [
        { x: 0, y: 0, outDx: s },
        { x: 0, y: 0, inDx: -s },
      ],
    };
    near(pathBounds(curve).width / s, 1 / Math.sqrt(3));
  }
  assert.deepEqual(pathBounds({ closed: false, points: [p(3, 4)] }), {
    x: 3,
    y: 4,
    width: 0,
    height: 0,
  });
  rejects(() => pathBounds({ points: [], closed: false }));
  rejects(() => pathBounds({ ...path, points: [{ ...a, inDx: NaN }, b] }));
  rejects(() => controlBounds([{ x: 1e308, y: 0, inDx: 1e308 }]));
  rejects(() => pathBounds(path, -1));
});

test("bounds margins include edge contact and reject impossible extents", () => {
  assert.equal(boundsOverlap(box, { ...box, x: 4 }), true);
  assert.equal(boundsOverlap(box, { ...box, x: 4.1 }), false);
  assert.deepEqual(expandBounds(box, -3), { x: -1, y: 5, width: 2, height: 0 });
  rejects(() => expandBounds(box, -4));
  rejects(() => expandBounds({ x: 1e308, y: 0, width: 1e308, height: 1 }, 0));
});

test("exact quarter turns preserve native boxes without erasing small rotations", () => {
  const quarter = Math.PI / 2;
  assert.deepEqual(rotate(quarter), [0, 1, -1, 0, 0, 0]);
  assert.deepEqual(rotate(-quarter), [0, -1, 1, 0, 0, 0]);
  assert.deepEqual(rotate(3 * quarter), rotate(-quarter));
  assert.deepEqual(rotate(-3 * quarter), rotate(quarter));
  assert.deepEqual(rotate(2 * quarter), [-1, 0, 0, -1, 0, 0]);
  assert.deepEqual(rotate(-4 * quarter), [1, 0, 0, 1, 0, 0]);
  assert.deepEqual(rotate(5 * quarter), rotate(quarter));
  assert.notEqual(rotate(quarter + Number.EPSILON)[0], 0);
  assert.notEqual(rotate(1e-18)[1], 0);
  rejects(() => rotate(Infinity));
});
