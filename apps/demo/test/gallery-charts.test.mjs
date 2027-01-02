import assert from "node:assert/strict";
import test from "node:test";
import { works } from "../src/gallery/charts.ts";
import { runWork } from "./gallery-helpers.mjs";

async function draw(suffix, gesture, overrides) {
  const work = works.find((w) => w.id === "pg-charts-" + suffix);
  assert.ok(work, suffix);
  return (await runWork(work, gesture, overrides)).commands;
}
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + " ≠ " + b);
const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const center = ({ x, y, width, height }) => ({
  x: x + width / 2,
  y: y + height / 2,
});
const inside = (point, box) =>
  point.x >= box.x - 1e-6 &&
  point.x <= box.x + box.width + 1e-6 &&
  point.y >= box.y - 1e-6 &&
  point.y <= box.y + box.height + 1e-6;
const tall = { box: { x: 30, y: 60, width: 90, height: 600 } };

test("Inventory links carry the signed balance into each bar and the outlined total", async () => {
  const commands = await draw("waterfall");
  const zero = commands[0].points[0].y;
  let y = zero;
  const changes = [];
  for (let i = 1; i < commands.length - 1; i += 2) {
    const bar = commands[i].box;
    const [a, b] = commands[i + 1].points;
    near(a.x, bar.x + bar.width);
    near(b.x, commands[i + 2].box.x);
    near(a.y, b.y);
    near(Math.min(y, b.y), bar.y);
    near(Math.abs(y - b.y), bar.height);
    changes.push(Math.round(((y - b.y) * 90) / 480));
    y = b.y;
  }
  assert.deepEqual(changes, [38, 26, -17, 35, -23, -12, 21]);
  const total = commands.at(-1);
  assert.equal(total.fill, null);
  near(total.box.y, y);
  near(total.box.height, zero - y);
  near((await draw("waterfall", tall)).at(-1).box.height, (600 * 68) / 90);
});

test("Whisker caps, boxes, medians and isolated points recover four distributions", async () => {
  const commands = await draw("box-whisker");
  const values = [];
  for (let i = 0; i < commands.length; i += 6) {
    const [line, left, right, box, median, dot] = commands.slice(i);
    const [a, b] = line.points;
    const q1 = box.box.x,
      q3 = q1 + box.box.width;
    near(a.x, left.points[0].x);
    near(b.x, right.points[0].x);
    near(center(dot.box).y, a.y);
    const m = median.points[0].x;
    assert.ok(a.x < q1 && q1 < m && m < q3 && q3 < b.x);
    assert.ok(median.points.every((q) => inside(q, box.box) && q.x === m));
    const out = center(dot.box).x;
    assert.ok(out < q1 - 1.5 * (q3 - q1) || out > q3 + 1.5 * (q3 - q1));
    values.push(
      [a.x, q1, m, q3, b.x, out].map((x) => Math.round(((x - 236) * 60) / 696)),
    );
  }
  assert.deepEqual(values, [
    [5, 13, 18, 25, 41, 52],
    [18, 26, 33, 39, 49, 3],
    [9, 17, 29, 32, 40, 57],
    [21, 31, 36, 43, 54, 7],
  ]);
});

test("The rank permutation crosses and only risers end in upward triangles", async () => {
  const c = await draw("slope-ranking");
  const ranks = [];
  for (let i = 0; i < c.length; i += 4) {
    const [a, b] = c[i + 1].points;
    near(distance(a, center(c[i + 2].box)), 0);
    const mark = c[i + 3];
    if (b.y < a.y) {
      assert.ok(mark.closed);
      const [top, l, r] = mark.points;
      assert.ok(top.y < b.y && l.y > b.y && r.y > b.y);
      near(top.x, b.x);
    } else near(distance(center(mark.box), b), 0);
    ranks.push(0.5 + (b.y - 140) / 80);
  }
  assert.deepEqual(ranks, [3, 1, 5, 2, 6, 4]);
  assert.ok(ranks.some((n, i) => n > ranks[i + 1]));
});

test("Dot areas encode practice minutes and the only frame covers the longest run", async () => {
  const c = await draw("punch-calendar");
  const days = Array(70).fill(0),
    boxed = [];
  assert.equal(c.filter((q) => q.type === "rect").length, 1);
  for (const { box } of c.slice(0, -1)) {
    const q = center(box);
    const day =
      Math.floor(((q.x - 236) * 10) / 696) * 7 +
      Math.floor(((q.y - 140) * 7) / 480);
    const minutes = (box.width / ((2 * 0.34 * 480) / 7)) ** 2 * 40;
    near(minutes, Math.round(minutes));
    days[day] = Math.round(minutes);
    if (inside(q, c.at(-1).box)) boxed.push(day);
  }
  assert.deepEqual(days.slice(0, 7), [10, 25, 0, 0, 40, 20, 0]);
  const longest = Math.max(
    ...days.map((_, i) => {
      let j = i;
      while (days[j]) j++;
      return j - i;
    }),
  );
  assert.equal(longest, 7);
  assert.deepEqual(boxed, [28, 29, 30, 31, 32, 33, 34]);
  assert.ok(boxed.every((day) => days[day] > 0));
});

test("Long-side cuts rotate while child areas conserve each project share", async () => {
  for (const gesture of [undefined, tall]) {
    const c = await draw("partition-tree", gesture);
    const area = (b) => b.width * b.height;
    const { width, height } = gesture?.box ?? { width: 696, height: 480 };
    const gap = c[0].stroke;
    near(c[0].box.width + 2 * gap, width * (gesture ? 1 : 0.48));
    near(c[0].box.height + 2 * gap, height * (gesture ? 0.48 : 1));
    for (const [i, weights] of [
      [24, 12, 12],
      [16, 8, 8],
      [10, 6, 4],
    ].entries()) {
      const parent = c[i * 4].box;
      const total = weights.reduce((a, b) => a + b);
      near(
        ((parent.width + 2 * gap) * (parent.height + 2 * gap)) /
          (width * height),
        total / 100,
      );
      for (const [j, w] of weights.entries()) {
        const { box, stroke } = c[i * 4 + j + 1];
        assert.ok(stroke < gap);
        assert.ok(
          inside(box, parent) &&
            inside({ x: box.x + box.width, y: box.y + box.height }, parent),
        );
        near(area(box) / area(parent), w / total);
      }
    }
  }
});

test("Both prediction ranges start at the cutoff, widen and straddle the median", async () => {
  const [outer, inner, cut, median, ...observations] =
    await draw("uncertainty-band");
  const first = observations.length - 1;
  near(cut.points[0].x, median.points[first].x);
  near(cut.points[1].x, median.points[first].x);
  assert.ok(outer.closed && inner.closed);
  for (const [i, m] of median.points.slice(first).entries()) {
    for (const [band, width] of [
      [outer, 0.045],
      [inner, 0.021],
    ]) {
      const low = band.points[i],
        high = band.points.at(-1 - i);
      near(low.x, m.x);
      near(high.x, m.x);
      near(low.y - m.y, width * i * 480);
      near(m.y - high.y, width * i * 480);
    }
  }
});

test("Interior cubic extrema move with the handles and endpoints never receive marks", async () => {
  const [profile, peak, trough] = await draw("profile-extrema");
  assert.equal(profile.points.length, 3);
  assert.ok(peak.closed && peak.points[0].y < profile.points[0].y);
  assert.ok(center(trough.box).y > profile.points[1].y);
  // Linear x(t) with a symmetric arch gives an exact turning point at t = 1/2.
  for (const dy of [-80, 120]) {
    const points = [
      { x: 10, y: 200, outDx: 100, outDy: dy },
      { x: 310, y: 200, inDx: -100, inDy: dy },
    ];
    const marks = await draw("profile-extrema", { points, closed: false });
    assert.equal(marks.length, 2);
    const q = marks[1];
    if (dy > 0) near(distance(center(q.box), { x: 160, y: 290 }), 0);
    else {
      near(q.points[0].x, 160);
      near(q.points[0].y + 24, 140);
    }
  }
  const straight = [
    { x: 10, y: 50 },
    { x: 80, y: 100 },
  ];
  assert.equal(
    (await draw("profile-extrema", { points: straight, closed: false })).length,
    1,
  );
  const zigzag = [...straight, { x: 130, y: 20 }, { x: 160, y: 90 }];
  assert.equal(
    (await draw("profile-extrema", { points: zigzag, closed: false })).length,
    3,
  );
});

test("Hatches change lean at a cubic crossing without spanning the intersection", async () => {
  const points = [
    { x: 0, y: 300, outDx: 200, outDy: -240 },
    { x: 600, y: 300, inDx: -200, inDy: 240 },
  ];
  const commands = await draw("baseline-area", { points, closed: false });
  const sides = new Set();
  for (const line of commands.slice(0, -2)) {
    const [start, end] = line.points;
    near(start.y, 300);
    assert.ok((start.x - 300) * (end.x - 300) >= 0);
    const t = end.x / 600;
    assert.ok(Math.abs(end.y - 300 - 720 * t * (1 - t) * (2 * t - 1)) < 1e-4);
    near(end.x - start.x, 0.42 * Math.abs(end.y - start.y));
    sides.add(Math.sign(end.y - start.y));
  }
  assert.equal(sides.size, 2);
  const flat = points.map(({ x, y }) => ({ x, y }));
  const base = await draw("baseline-area", { points: flat, closed: false });
  assert.equal(base.length, 2);
  near(distance(...base[0].points), 600);
});

test("Cohorts start at full enrollment and brackets link equal lesson indices", async () => {
  const c = await draw("paired-cohorts");
  for (const [i, n] of [156, 145].entries()) {
    const zero = c[2 * i].points[0].y;
    const stairs = c[2 * i + 1].points;
    const h = zero - stairs[0].y;
    const linked = c[4].points[i];
    const bracket = c[5 + i * 2].points;
    near((bracket[0].y + bracket[3].y) / 2, linked.y);
    near(bracket[0].x, linked.x);
    near(linked.x, (stairs[6].x + stairs[7].x) / 2);
    near(linked.y, stairs[6].y);
    near((zero - linked.y) / h, Math.round(n * (i ? 0.54 : 0.68)) / n);
    for (let k = 0; k < stairs.length; k += 2) {
      near(stairs[k].y, stairs[k + 1].y);
      if (k) {
        near(stairs[k].x, stairs[k - 1].x);
        assert.ok(stairs[k].y > stairs[k - 1].y);
      }
    }
  }
});

test("Every split conserves ribbon width, also reversed and with coincident targets", async () => {
  const a = { x: 20, y: 30, width: 180, height: 150 },
    b = { ...a, x: 500, y: 230 };
  for (const targets of [undefined, [b, a], [a, a]]) {
    const c = await draw("flow-balance", targets ? { targets } : undefined);
    const inlet = c.at(-1).points;
    const width = distance(inlet[0], inlet[3]);
    let edge = inlet[1],
      sum = 0;
    for (const [i, share] of [0.5, 0.3, 0.2].entries()) {
      const [start, end, other, last] = c[i * 2].points;
      near(distance(edge, start), 0);
      near(distance(start, last) / width, share);
      near(distance(end, other) / width, share);
      near(distance(...c[i * 2 + 1].points), distance(end, other));
      edge = last;
      sum += distance(end, other);
    }
    near(distance(edge, inlet[2]), 0);
    near(sum, width);
    if (targets)
      assert.equal(
        Math.sign(inlet[1].x - inlet[0].x),
        targets[0] === b ? -1 : 1,
      );
  }
});

test("Repeated peak and trough anchors retain exactly one interior mark", async () => {
  const start = { x: 120, y: 520 };
  const end = { x: 980, y: 590 };
  for (const y of [340, 680]) {
    const turn = { x: 620, y };
    const [, mark] = await draw("profile-extrema", {
      points: [start, turn, end],
      closed: false,
    });
    assert.equal(mark.type, y === 340 ? "path" : "ellipse");
    for (const repeats of [2, 4]) {
      const points = [start, ...Array(repeats).fill(turn), end];
      const [curve, ...marks] = await draw("profile-extrema", {
        points,
        closed: false,
      });
      assert.equal(curve.points.length, points.length);
      assert.deepEqual(marks, [mark]);
    }
  }
  // A loop can share both anchors without being stationary.
  const [loop, ...marks] = await draw("profile-extrema", {
    points: [
      { ...start, outDx: 90, outDy: -100 },
      { ...start, inDx: -90, inDy: -100 },
    ],
    closed: true,
  });
  assert.ok(loop.closed);
  assert.equal(marks.length, 1);
  near(marks[0].points[0].y + 24, start.y - 75);
});

test("Closing along the baseline preserves both sets of hatches at different slopes", async () => {
  const example = await draw("baseline-area");
  const original = example.at(-1).points;
  assert.equal(example.length, 38);
  for (const points of [
    original,
    original.map((p, i) => (i === 0 ? { ...p, outDy: -410 } : p)),
    original.map((p) => ({
      ...p,
      y: 800 - p.y,
      inDy: -p.inDy,
      outDy: -p.outDy,
    })),
  ]) {
    const open = await draw("baseline-area", { points, closed: false });
    const closed = await draw("baseline-area", { points, closed: true });
    assert.ok(closed.at(-1).closed);
    assert.deepEqual(closed.slice(0, -1), open.slice(0, -1));
    const [a, b] = closed.at(-2).points;
    const side = (q) => (q.y - a.y) * (b.x - a.x) - (q.x - a.x) * (b.y - a.y);
    const signs = new Set();
    for (const line of closed.slice(0, -2)) {
      const [start, end] = line.points;
      near(side(start), 0);
      signs.add(Math.sign(side(end)));
    }
    assert.deepEqual(signs, new Set([-1, 1]));
  }
});

test("Dense pen traces leave room for auxiliary geometry and preserve both endpoints", async () => {
  for (const n of [3999, 4000]) {
    const points = Array.from({ length: n }, (_, j) => ({
      x: 100 + (j % 950),
      y: j % 2 === 0 ? 210 : 230,
    }));
    for (const suffix of ["profile-extrema", "baseline-area"]) {
      const commands = await draw(suffix, { points, closed: false });
      const vertices = commands.reduce(
        (sum, c) => sum + (c.points?.length ?? 0),
        0,
      );
      assert.ok(vertices <= 4000);
      const trace =
        suffix === "profile-extrema" ? commands[0] : commands.at(-1);
      assert.equal(trace.closed, false);
      assert.equal(
        trace.points.length,
        suffix === "profile-extrema" ? n : 3998,
      );
      for (const j of [0, -1]) {
        near(distance(trace.points.at(j), points.at(j)), 0);
        if (suffix === "baseline-area")
          near(distance(commands[0].points.at(j), points.at(j)), 0);
      }
    }
  }
});
